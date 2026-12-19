import type { SyncStatus } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { fetchSyndication } from "@/lib/tourinsoft/client"
import { mapOffer, type MappedOffer, type MappedPhoto } from "@/lib/tourinsoft/map"
import { persistPhotos, replacePhotosData } from "@/lib/tourinsoft/photos"
import type { AudiencePricing } from "@/lib/events/pricing"
import type { TourinsoftOffer } from "@/lib/tourinsoft/types"
import { isAiConfigured, translateText } from "@/lib/ai/client"
import { correctImportedTexts } from "@/lib/ai/correct-texts"
import { geocodeNormandyAddress } from "@/lib/geo/geocode"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import { expirePublicDataNow } from "@/lib/revalidate-public"
import { refreshEventQualitySafely } from "@/lib/quality/store"
import { recordUpstreamDecisions, TRACKED_SELECT } from "@/lib/tourinsoft/changes"
import {
  encodeTracked,
  locallyEditedFields,
  planUpstreamChanges,
  readSnapshot,
  sameTrackedValue,
  TRACKED_FIELDS,
  type TrackedField,
  type TrackedPhoto,
  type TrackedSnapshot,
} from "@/lib/tourinsoft/tracked-fields"

export const TOURINSOFT_SOURCE = "tourinsoft"

// A run that never finished (crash, redeploy) stops blocking new runs after this.
const STALE_RUN_MS = 30 * 60 * 1000

export type SyncTrigger = "cron" | "scheduler" | "manual" | "cli"

export type SyncStats = {
  total: number
  created: number
  updated: number
  skipped: number
  failed: number
}

export type SyncRunResult =
  | { status: "skipped"; reason: "already-running" }
  | { status: SyncStatus; runId: string; stats: SyncStats; error?: string }

// Tourinsoft is French-only. A failed or unconfigured translation is non-fatal:
// the EN field stays as it was and /en falls back to FR.
const translateToEn = async (text: string | null): Promise<string | null> => {
  if (!text || !isAiConfigured()) return null
  try {
    return await translateText(text, "fr", "en")
  } catch (error) {
    console.error("Tourinsoft EN translation failed:", error)
    return null
  }
}

type TranslatableField = "title" | "description" | "pricing"

type CurrentTexts = {
  titleFr: string
  titleEn: string | null
  descriptionFr: string
  descriptionEn: string | null
  pricingFr: string | null
  pricingEn: string | null
}

type EnglishFields = {
  titleEn?: string | null
  descriptionEn?: string | null
  pricingEn?: string | null
}

// Only (re)translate a field when its French source changed or no English exists,
// so manual EN corrections survive unrelated upstream updates.
export const translateChangedFields = async (
  mapped: Pick<MappedOffer, "titleFr" | "descriptionFr" | "pricingFr">,
  current: CurrentTexts | null
): Promise<EnglishFields> => {
  const fields: TranslatableField[] = ["title", "description", "pricing"]
  const entries = await Promise.all(
    fields.map(async (field) => {
      const fr = mapped[`${field}Fr`]
      const currentFr = current?.[`${field}Fr`] ?? null
      const currentEn = current?.[`${field}En`] ?? null
      if (current && fr === currentFr && currentEn) return null
      const en = await translateToEn(fr)
      // Keep the previous translation when the new one could not be produced.
      if (en === null && current && fr === currentFr) return null
      return [`${field}En`, en] as const
    })
  )
  return Object.fromEntries(entries.filter((entry) => entry !== null)) as EnglishFields
}

type SourceTexts = {
  titleFr: string
  descriptionFr: string
  sourceTitleFr: string | null
  sourceDescriptionFr: string | null
  textsCorrectedAt: Date | null
}

export type CorrectedTexts = SourceTexts & { sourceTitleFr: string; sourceDescriptionFr: string }

// The imported texts are kept as the source; the public copy is proofread by AI.
// While the source does not change, the current copy (corrected or edited) stays.
// Without AI, the raw text is used and `textsCorrectedAt` stays null so the
// admin batch can correct it later.
export const correctChangedTexts = async (
  mapped: Pick<MappedOffer, "titleFr" | "descriptionFr">,
  current: SourceTexts | null,
  { useAi = true }: { useAi?: boolean } = {}
): Promise<CorrectedTexts> => {
  const source = { sourceTitleFr: mapped.titleFr, sourceDescriptionFr: mapped.descriptionFr }
  if (
    current &&
    current.sourceTitleFr === mapped.titleFr &&
    current.sourceDescriptionFr === mapped.descriptionFr
  ) {
    // Pick the text fields only: `current` is a wider row (pricing, EN copy…) whose
    // stale values would otherwise overwrite the freshly mapped offer.
    return {
      titleFr: current.titleFr,
      descriptionFr: current.descriptionFr,
      textsCorrectedAt: current.textsCorrectedAt,
      ...source,
    }
  }
  const raw = { titleFr: mapped.titleFr, descriptionFr: mapped.descriptionFr, ...source }
  if (!useAi || !isAiConfigured()) return { ...raw, textsCorrectedAt: null }
  try {
    const corrected = await correctImportedTexts({
      title: mapped.titleFr,
      description: mapped.descriptionFr,
    })
    return {
      titleFr: corrected.title,
      descriptionFr: corrected.description,
      ...source,
      textsCorrectedAt: new Date(),
    }
  } catch (error) {
    console.error("Imported text correction failed:", error)
    return { ...raw, textsCorrectedAt: null }
  }
}

export const withGeocodedCoordinates = async (mapped: MappedOffer): Promise<MappedOffer> => {
  if (isInNormandyBounds(mapped)) return mapped

  const coordinates = await geocodeNormandyAddress(mapped)
  return coordinates ? { ...mapped, ...coordinates } : mapped
}

// Two offers can share a title ("Visite nocturne"): suffix the slug instead of
// failing the create on the unique constraint.
export const ensureUniqueSlug = async (base: string): Promise<string> => {
  const taken = await prisma.event.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  })
  const slugs = new Set(taken.map((event) => event.slug))
  if (!slugs.has(base)) return base
  let index = 2
  while (slugs.has(`${base}-${index}`)) index++
  return `${base}-${index}`
}

export type CreateEventOptions = {
  published?: boolean
  downloadPhotos?: boolean
  translate?: boolean
}

// New offer → published. Visibility before the festival is governed by the
// per-department embargo, not by this flag. The v1 recovery import reuses this
// path with drafts and, for local runs, without photos or translation.
export const createEventFromOffer = async (
  mapped: MappedOffer,
  { published = true, downloadPhotos = true, translate = true }: CreateEventOptions = {}
): Promise<string> => {
  const { photos: rawPhotos, slug, ...data } = mapped
  const [photos, texts, uniqueSlug] = await Promise.all([
    downloadPhotos ? persistPhotos(rawPhotos) : [],
    correctChangedTexts(mapped, null, { useAi: translate }),
    ensureUniqueSlug(slug),
  ])
  const en = translate ? await translateChangedFields({ ...mapped, ...texts }, null) : {}
  const { id } = await prisma.event.create({
    data: {
      ...data,
      ...texts,
      ...en,
      slug: uniqueSlug,
      tourinsoftSnapshot: encodeTracked(mapped),
      published,
      publishedAt: published ? new Date() : null,
      coverImage: photos[0]?.url ?? null,
      photos: { create: photos },
    },
    select: { id: true },
  })
  await refreshEventQualitySafely(id)
  return id
}

type PricingLocks = {
  pricingTypeSetByEditor: boolean
  childrenPricingTypeSetByEditor: boolean
  /** The child amounts wait for an editor's choice (see updateEvent). */
  holdAmounts?: boolean
}

// An editor's explicit choice wins over the feed, for each audience separately. The
// child amounts follow the feed until an editor acts on the event.
export const pricingPatch = (pricing: AudiencePricing, locks: PricingLocks) => ({
  ...(locks.pricingTypeSetByEditor ? {} : { pricingType: pricing.pricingType }),
  ...(locks.childrenPricingTypeSetByEditor
    ? {}
    : { childrenPricingType: pricing.childrenPricingType }),
  ...(locks.holdAmounts
    ? {}
    : { childrenPriceMin: pricing.childrenPriceMin, childrenPriceMax: pricing.childrenPriceMax }),
})

// Event columns behind each tracked field, left out of the update while held.
const HELD_COLUMNS: Partial<Record<TrackedField, (keyof MappedOffer)[]>> = {
  coordinates: ["latitude", "longitude"],
  // Texts, pricing and photos go through their own paths below.
  titleFr: [],
  descriptionFr: [],
  pricingType: [],
  childrenPricingType: [],
  childrenPrice: [],
  photos: [],
}

type CurrentPhotos = { coverImage: string | null; photos: TrackedPhoto[] }

// Feed photos whose downloads all fail leave the current ones until the next update.
const photosUpdate = async (feed: MappedPhoto[], current: CurrentPhotos) => {
  const persisted = await persistPhotos(feed)
  if (feed.length && !persisted.length) return {}
  return replacePhotosData(persisted, current)
}

// The imported source is the texts' baseline: the public copy is AI-corrected.
const syncBaseline = (current: {
  tourinsoftSnapshot: unknown
  sourceTitleFr: string | null
  sourceDescriptionFr: string | null
}): Partial<TrackedSnapshot> | null => {
  const snapshot = readSnapshot(current.tourinsoftSnapshot)
  const texts = {
    ...(current.sourceTitleFr !== null ? { titleFr: current.sourceTitleFr.trim() } : {}),
    ...(current.sourceDescriptionFr !== null
      ? { descriptionFr: current.sourceDescriptionFr.trim() }
      : {}),
  }
  return snapshot || Object.keys(texts).length ? { ...snapshot, ...texts } : null
}

// Known offer that changed upstream → overwrite Tourinsoft-owned fields, except
// those an editor owns (all of them once an editor acted on the event): a new
// upstream value for them waits for an editor's choice (lib/tourinsoft/tracked-fields).
// Photos are downloaded only when they changed. The slug is frozen (stable URLs) and
// `published` is never touched: editors unpublish, the sync never deletes nor unpublishes.
const updateEvent = async (mapped: MappedOffer, eventId: string): Promise<void> => {
  const current = await prisma.event.findUniqueOrThrow({
    where: { id: eventId },
    select: {
      ...TRACKED_SELECT,
      titleEn: true,
      descriptionEn: true,
      pricingEn: true,
      sourceTitleFr: true,
      sourceDescriptionFr: true,
      textsCorrectedAt: true,
      tourinsoftSnapshot: true,
      coverImage: true,
    },
  })
  const upstream = encodeTracked(mapped)
  const stored = encodeTracked(current)
  const decisions = planUpstreamChanges({
    current: stored,
    upstream,
    baseline: syncBaseline(current),
    markers: current,
  })
  const held = new Set(
    decisions.filter((decision) => decision.action !== "apply").map((decision) => decision.field)
  )
  const heldColumns = new Set(
    [...held].flatMap((field) => HELD_COLUMNS[field] ?? [field as keyof MappedOffer])
  )
  // Held fields keep their current value everywhere: in the update, the proofreading
  // and the translation (an unchanged French text keeps its English copy).
  const effective: MappedOffer = {
    ...mapped,
    ...Object.fromEntries([...heldColumns].map((column) => [column, current[column as never]])),
    ...(held.has("titleFr") ? { titleFr: current.sourceTitleFr ?? mapped.titleFr } : {}),
    ...(held.has("descriptionFr")
      ? { descriptionFr: current.sourceDescriptionFr ?? mapped.descriptionFr }
      : {}),
  }
  const {
    photos: _photos,
    slug: _frozenSlug,
    pricingType,
    childrenPricingType,
    childrenPriceMin,
    childrenPriceMax,
    ...data
  } = effective
  // English is translated from the corrected French, not from the raw import.
  const correctThenTranslate = async () => {
    const corrected = await correctChangedTexts(effective, current)
    // The editor's copy stays; the source moves on so the next sync knows this value.
    const texts = {
      ...corrected,
      ...(held.has("titleFr") ? { titleFr: current.titleFr } : {}),
      ...(held.has("descriptionFr") ? { descriptionFr: current.descriptionFr } : {}),
      sourceTitleFr: mapped.titleFr,
      sourceDescriptionFr: mapped.descriptionFr,
    }
    return { texts, en: await translateChangedFields({ ...effective, ...texts }, current) }
  }
  const photosChanged =
    !held.has("photos") && !sameTrackedValue("photos", stored.photos, upstream.photos)
  const [photos, { texts, en }] = await Promise.all([
    photosChanged ? photosUpdate(mapped.photos, current) : {},
    correctThenTranslate(),
  ])
  await prisma.event.update({
    where: { id: eventId },
    data: {
      ...data,
      ...pricingPatch(
        { pricingType, childrenPricingType, childrenPriceMin, childrenPriceMax },
        {
          pricingTypeSetByEditor: current.pricingTypeSetByEditor || held.has("pricingType"),
          childrenPricingTypeSetByEditor:
            current.childrenPricingTypeSetByEditor || held.has("childrenPricingType"),
          holdAmounts: held.has("childrenPrice"),
        }
      ),
      ...texts,
      ...en,
      ...photos,
      tourinsoftSnapshot: upstream,
    },
  })
  await recordUpstreamDecisions(eventId, decisions)
  await refreshEventQualitySafely(eventId)
}

type StoredPricing = AudiencePricing & PricingLocks & { id: string; humanActionAt: Date | null }

type StoredOffer = StoredPricing &
  Omit<Parameters<typeof encodeTracked>[0], "photos"> & {
    editorEditedFields: string[]
    tourinsoftSnapshot: unknown
    photos: (TrackedPhoto & { id: string })[]
  }

// Events imported before the markers existed have no baseline, and older baselines
// miss the fields tracked since. An unchanged offer gives them for free: the feed
// did not move since the last import, so any difference was made in the admin.
const seedBaseline = async (mapped: MappedOffer, current: StoredOffer): Promise<void> => {
  const snapshot = readSnapshot(current.tourinsoftSnapshot)
  if (TRACKED_FIELDS.every((field) => snapshot?.[field] !== undefined)) return
  const upstream = encodeTracked(mapped)
  const edited = snapshot ? [] : locallyEditedFields(encodeTracked(current), upstream)
  // Photos downloaded before their source was kept: none failed (same count), so
  // they are the feed's photos in the feed's order.
  const feed = [...mapped.photos].sort((a, b) => a.order - b.order)
  const unsourced =
    snapshot?.photos === undefined &&
    current.photos.length === feed.length &&
    current.photos.every((photo) => !photo.sourceUrl)
  await prisma.$transaction([
    prisma.event.update({
      where: { id: current.id },
      data: {
        tourinsoftSnapshot: { ...upstream, ...snapshot },
        editorEditedFields: [...new Set([...current.editorEditedFields, ...edited])],
      },
    }),
    ...(unsourced
      ? current.photos.map((photo, index) =>
          prisma.photo.update({ where: { id: photo.id }, data: { sourceUrl: feed[index].url } })
        )
      : []),
  ])
}

// The mapping improves without Tourinsoft touching the offer (all its days, accented
// towns): when it now reads the offer differently from the last import, import it again.
// The usual rules apply, so a field an editor changed is held, not overwritten.
// Coordinates may come from a geocoder that can fail, and an undated offer gets today's
// date: neither is a reading of the offer, so neither triggers a new import. Prices have
// their own refresh (refreshPricing), which leaves them to an editor who acted.
const REMAP_IGNORED = new Set<TrackedField>([
  "coordinates",
  "pricingType",
  "childrenPricingType",
  "childrenPrice",
])

const mappingMoved = (offer: TourinsoftOffer, mapped: MappedOffer, current: StoredOffer) => {
  if (!offer.DateHorairess?.some((horaire) => horaire.Datedebut)) return false
  const upstream = encodeTracked(mapped)
  // Mirrors seedBaseline, which has just completed a partial baseline with the feed.
  const baseline = { ...upstream, ...readSnapshot(current.tourinsoftSnapshot) }
  return TRACKED_FIELDS.some(
    (field) =>
      !REMAP_IGNORED.has(field) && !sameTrackedValue(field, baseline[field], upstream[field])
  )
}

// Offers imported while the AI was off or failing have no English, and an unchanged
// offer is never re-imported: translate only the missing fields. Returns whether it wrote.
const fillMissingEnglish = async (current: CurrentTexts & { id: string }): Promise<boolean> => {
  const en = await translateChangedFields(current, current)
  if (Object.keys(en).length === 0) return false
  await prisma.event.update({ where: { id: current.id }, data: en })
  return true
}

// Unchanged offers still get their prices recomputed: the derivation from the
// tariffs can improve without Tourinsoft touching the offer. Writes only on change,
// and never once an editor acted on the event: its prices are theirs to settle.
const refreshPricing = async (mapped: MappedOffer, current: StoredPricing): Promise<void> => {
  if (current.humanActionAt) return
  const patch = pricingPatch(mapped, current)
  const changed = (Object.keys(patch) as (keyof typeof patch)[]).some(
    (key) => patch[key] !== current[key]
  )
  if (!changed) return
  await prisma.event.update({ where: { id: current.id }, data: patch })
  await refreshEventQualitySafely(current.id)
}

// Reconcile the feed with our DB by `tourinsoftId`:
//   unknown → create · changed (Updated newer) → overwrite · unchanged → skip
//   (unless the mapping reads it differently now, or its English is missing: updated)
// Events missing from the feed are left untouched.
// `limit` caps create+update operations per run (skips are free).
export const reconcileOffers = async (
  offers: TourinsoftOffer[],
  limit: number = Infinity
): Promise<SyncStats> => {
  const existing = await prisma.event.findMany({
    where: { tourinsoftId: { not: null } },
    select: {
      ...TRACKED_SELECT,
      id: true,
      tourinsoftId: true,
      tourinsoftUpdatedAt: true,
      tourinsoftSnapshot: true,
      childrenPriceMin: true,
      childrenPriceMax: true,
      titleEn: true,
      descriptionEn: true,
      pricingEn: true,
    },
  })
  const byTourinsoftId = new Map(existing.map((event) => [event.tourinsoftId, event]))

  const stats: SyncStats = { total: offers.length, created: 0, updated: 0, skipped: 0, failed: 0 }

  for (const offer of offers) {
    if (stats.created + stats.updated >= limit) break
    try {
      const mapped = await withGeocodedCoordinates(mapOffer(offer))
      const current = byTourinsoftId.get(mapped.tourinsoftId)
      if (!current) {
        await createEventFromOffer(mapped)
        stats.created++
      } else if (
        current.tourinsoftUpdatedAt &&
        mapped.tourinsoftUpdatedAt &&
        mapped.tourinsoftUpdatedAt <= current.tourinsoftUpdatedAt
      ) {
        await seedBaseline(mapped, current)
        if (mappingMoved(offer, mapped, current)) {
          await updateEvent(mapped, current.id)
          stats.updated++
        } else {
          await refreshPricing(mapped, current)
          if (await fillMissingEnglish(current)) stats.updated++
          else stats.skipped++
        }
      } else {
        await updateEvent(mapped, current.id)
        stats.updated++
      }
    } catch (error) {
      stats.failed++
      console.error(`Tourinsoft sync failed for ${offer.SyndicObjectID}:`, error)
    }
  }

  return stats
}

const statusFromStats = (stats: SyncStats): SyncStatus => {
  if (stats.failed === 0) return "SUCCESS"
  return stats.created + stats.updated + stats.skipped > 0 ? "PARTIAL" : "FAILED"
}

// Records the run in `sync_runs` and refuses to overlap with a live run, so the
// Vercel cron, the self-hosted scheduler and manual calls can coexist safely.
export const runTourinsoftSync = async ({
  trigger,
  limit = Infinity,
  fetchOffers = fetchSyndication,
}: {
  trigger: SyncTrigger
  limit?: number
  fetchOffers?: () => Promise<TourinsoftOffer[]>
}): Promise<SyncRunResult> => {
  const running = await prisma.syncRun.findFirst({
    where: {
      source: TOURINSOFT_SOURCE,
      status: "RUNNING",
      startedAt: { gt: new Date(Date.now() - STALE_RUN_MS) },
    },
    select: { id: true },
  })
  if (running) return { status: "skipped", reason: "already-running" }

  const run = await prisma.syncRun.create({
    data: { source: TOURINSOFT_SOURCE, trigger },
    select: { id: true },
  })

  try {
    const offers = await fetchOffers()
    const stats = await reconcileOffers(offers, limit)
    const status = statusFromStats(stats)
    await prisma.syncRun.update({
      where: { id: run.id },
      data: { ...stats, status, finishedAt: new Date() },
    })
    // Imported events show on many cached pages: refresh them now, not within the half hour.
    // The CLI runs outside the server and leaves that to the cache windows.
    if (stats.created + stats.updated > 0 && !(await expirePublicDataNow("events"))) {
      console.warn("Tourinsoft sync: cached pages refresh within their revalidate window")
    }
    return { status, runId: run.id, stats }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await prisma.syncRun.update({
      where: { id: run.id },
      data: { status: "FAILED", finishedAt: new Date(), error: message.slice(0, 500) },
    })
    const stats: SyncStats = { total: 0, created: 0, updated: 0, skipped: 0, failed: 0 }
    return { status: "FAILED", runId: run.id, stats, error: message }
  }
}

export type SyncRunSummary = {
  status: SyncStatus
  trigger: string
  startedAt: Date
  finishedAt: Date | null
  total: number
  created: number
  updated: number
  skipped: number
  failed: number
}

export const getLastTourinsoftRun = async (): Promise<SyncRunSummary | null> =>
  prisma.syncRun.findFirst({
    where: { source: TOURINSOFT_SOURCE },
    orderBy: { startedAt: "desc" },
    select: {
      status: true,
      trigger: true,
      startedAt: true,
      finishedAt: true,
      total: true,
      created: true,
      updated: true,
      skipped: true,
      failed: true,
    },
  })
