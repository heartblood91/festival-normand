import { randomUUID } from "node:crypto"
import { altContext, isUsableImageUrl } from "@/lib/admin/alt-text"
import { generateAltTexts, type GeneratedAlt } from "@/lib/ai/alt-text"
import { AiError, getAiStatus } from "@/lib/ai/client"
import { prisma } from "@/lib/prisma"
import { refreshEventQualitySafely } from "@/lib/quality/store"
import { expirePublicDataNow, type PublicCacheTag } from "@/lib/revalidate-public"

// Not "use server": sync, saves and the guarded batch action call it, never a browser.

/** A failed image is retried by the automatic passes after this delay; the editor's batch retries at once. */
export const ALT_RETRY_AFTER_MS = 6 * 60 * 60 * 1000
/** Events one batch may visit, like a quality agent run. */
export const MAX_ALT_EVENTS = 100
/** Events a Tourinsoft sync describes at its end; the batch picks up the rest. */
export const SYNC_ALT_EVENTS = 20
const SYNC_TIME_BUDGET_MS = 4 * 60 * 1000
const GALLERY_BATCH = 50
const CONCURRENCY = 3

/** Ceiling of one batch in USD (public API equivalent); ALT_TEXT_MAX_COST_USD overrides it. */
export const defaultAltMaxCostUsd = () => {
  const value = Number(process.env.ALT_TEXT_MAX_COST_USD)
  return Number.isFinite(value) && value > 0 ? value : 2
}

// These errors hit every image alike: the pass stops instead of failing each one.
const STOPPING_ERRORS = new Set(["disabled", "unavailable", "unsupported", "timeout"])

export type AltPassResult = {
  written: number
  failed: number
  costUsd: number
  /** Why the pass stopped before the end, for the editor. */
  stopped: "ai-disabled" | "ai-unavailable" | "cost-cap" | "time-budget" | null
}

type Pass = AltPassResult & {
  runId: string
  userId: string | null
  maxCostUsd: number
  deadline: number
  /** Public data that now shows new alts. */
  touched: Set<PublicCacheTag>
}

const newPass = ({
  userId = null,
  maxCostUsd = defaultAltMaxCostUsd(),
  timeBudgetMs = Infinity,
}: PassOptions): Pass => ({
  written: 0,
  failed: 0,
  costUsd: 0,
  stopped: null,
  runId: randomUUID(),
  userId,
  maxCostUsd,
  deadline: Date.now() + timeBudgetMs,
  touched: new Set(),
})

type PassOptions = { userId?: string | null; maxCostUsd?: number; timeBudgetMs?: number }

const canContinue = (pass: Pass) => {
  if (pass.stopped) return false
  if (pass.costUsd >= pass.maxCostUsd) pass.stopped = "cost-cap"
  else if (Date.now() >= pass.deadline) pass.stopped = "time-budget"
  return !pass.stopped
}

const isBlank = (value: string | null | undefined) => !value?.trim()

const isDue = (failedAt: Date | null, retryFailedBefore: Date) =>
  !failedAt || failedAt < retryFailedBefore

/** One image: the alt, or null when this image failed (the pass goes on). */
const describeImage = async (
  pass: Pass,
  url: string,
  context: string,
  eventId: string | null
): Promise<GeneratedAlt | null> => {
  if (!isUsableImageUrl(url)) {
    pass.failed++
    return null
  }
  try {
    const { alt, usage } = await generateAltTexts(url, context, {
      eventId,
      runId: pass.runId,
      userId: pass.userId,
    })
    pass.costUsd += usage.costUsd
    if (alt) pass.written++
    else pass.failed++
    return alt
  } catch (error) {
    pass.failed++
    if (error instanceof AiError && STOPPING_ERRORS.has(error.kind))
      pass.stopped = error.kind === "disabled" ? "ai-disabled" : "ai-unavailable"
    return null
  }
}

const blankAlt = (field: "coverImageAltFr" | "altFr") => ({
  OR: [{ [field]: null }, { [field]: "" }],
})

/**
 * Describes the cover and the photos of one event that have no text
 * alternative. Writes are conditional: an editor's text typed meanwhile, or a
 * new cover, always wins over the AI answer.
 */
const describeEvent = async (pass: Pass, eventId: string, retryFailedBefore: Date) => {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      titleFr: true,
      descriptionFr: true,
      location: true,
      city: true,
      coverImage: true,
      coverImageAltFr: true,
      coverImageAltEn: true,
      coverImageAltByAi: true,
      coverImageAltFailedAt: true,
      photos: {
        select: { id: true, url: true, title: true, altFr: true, altFailedAt: true },
        orderBy: { order: "asc" },
      },
    },
  })
  if (!event) return
  const context = altContext({
    title: event.titleFr,
    place: event.location,
    commune: event.city,
    description: event.descriptionFr,
  })
  let cover = isBlank(event.coverImageAltFr)
    ? null
    : {
        fr: event.coverImageAltFr ?? "",
        en: event.coverImageAltEn ?? "",
        byAi: event.coverImageAltByAi,
      }
  let changed = false

  if (
    event.coverImage &&
    !cover &&
    isDue(event.coverImageAltFailedAt, retryFailedBefore) &&
    canContinue(pass)
  ) {
    const alt = await describeImage(pass, event.coverImage, context, eventId)
    const sameCover = { id: eventId, coverImage: event.coverImage }
    if (alt) {
      const { count } = await prisma.event.updateMany({
        where: { ...sameCover, ...blankAlt("coverImageAltFr") },
        data: {
          coverImageAltFr: alt.fr,
          coverImageAltEn: alt.en || null,
          coverImageAltByAi: true,
          coverImageAltFailedAt: null,
        },
      })
      if (count) {
        cover = { ...alt, byAi: true }
        pass.touched.add("events")
      }
    } else {
      await prisma.event.updateMany({
        where: sameCover,
        data: { coverImageAltFailedAt: new Date() },
      })
    }
    changed = true
  }

  for (const photo of event.photos) {
    if (!isBlank(photo.altFr) || !isDue(photo.altFailedAt, retryFailedBefore)) continue
    // The first photo is usually the cover: one description serves both.
    const reused = photo.url === event.coverImage ? cover : null
    if (!reused && !canContinue(pass)) break
    const photoContext = photo.title ? `Légende de la photo : ${photo.title}\n${context}` : context
    const alt = reused ?? (await describeImage(pass, photo.url, photoContext, eventId))
    const samePhoto = { id: photo.id, url: photo.url }
    if (alt) {
      pass.touched.add("events")
      await prisma.photo.updateMany({
        where: { ...samePhoto, ...blankAlt("altFr") },
        data: {
          altFr: alt.fr,
          altEn: alt.en || null,
          altByAi: reused ? reused.byAi : true,
          altFailedAt: null,
        },
      })
    } else await prisma.photo.updateMany({ where: samePhoto, data: { altFailedAt: new Date() } })
  }

  if (changed) await refreshEventQualitySafely(eventId)
}

const altSearchWhere = (retryFailedBefore: Date) => ({
  OR: [
    {
      coverImage: { not: null },
      AND: [
        { NOT: { coverImage: "" } },
        blankAlt("coverImageAltFr"),
        {
          OR: [
            { coverImageAltFailedAt: null },
            { coverImageAltFailedAt: { lt: retryFailedBefore } },
          ],
        },
      ],
    },
    {
      photos: {
        some: {
          AND: [
            blankAlt("altFr"),
            { OR: [{ altFailedAt: null }, { altFailedAt: { lt: retryFailedBefore } }] },
          ],
        },
      },
    },
  ],
})

const runPool = async <T>(items: T[], pass: Pass, work: (item: T) => Promise<void>) => {
  const queue = [...items]
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined && canContinue(pass); item = queue.shift())
      await work(item)
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker))
}

const describeGallery = async (pass: Pass, retryFailedBefore: Date, ids?: string[]) => {
  const photos = await prisma.galleryPhoto.findMany({
    where: {
      ...(ids ? { id: { in: ids } } : {}),
      altFr: "",
      OR: [{ altFailedAt: null }, { altFailedAt: { lt: retryFailedBefore } }],
    },
    select: { id: true, url: true, year: true },
    orderBy: [{ year: "desc" }, { order: "asc" }],
    take: GALLERY_BATCH,
  })
  await runPool(photos, pass, async (photo) => {
    const alt = await describeImage(
      pass,
      photo.url,
      `Retour en images du festival Pierres en Lumières ${photo.year}`,
      null
    )
    const samePhoto = { id: photo.id, url: photo.url }
    if (alt) pass.touched.add("gallery")
    if (alt)
      await prisma.galleryPhoto.updateMany({
        where: { ...samePhoto, altFr: "" },
        data: { altFr: alt.fr, altEn: alt.en || null, altByAi: true, altFailedAt: null },
      })
    else
      await prisma.galleryPhoto.updateMany({ where: samePhoto, data: { altFailedAt: new Date() } })
  })
}

const describeNews = async (pass: Pass, retryFailedBefore: Date, ids?: string[]) => {
  const news = await prisma.news.findMany({
    where: {
      ...(ids ? { id: { in: ids } } : {}),
      coverImage: { not: null },
      AND: [
        { NOT: { coverImage: "" } },
        blankAlt("coverImageAltFr"),
        {
          OR: [
            { coverImageAltFailedAt: null },
            { coverImageAltFailedAt: { lt: retryFailedBefore } },
          ],
        },
      ],
    },
    select: { id: true, titleFr: true, coverImage: true },
    orderBy: { createdAt: "desc" },
    take: GALLERY_BATCH,
  })
  await runPool(news, pass, async (item) => {
    if (!item.coverImage) return
    const alt = await describeImage(pass, item.coverImage, item.titleFr, null)
    const sameCover = { id: item.id, coverImage: item.coverImage }
    if (alt) pass.touched.add("news")
    if (alt)
      await prisma.news.updateMany({
        where: { ...sameCover, ...blankAlt("coverImageAltFr") },
        data: {
          coverImageAltFr: alt.fr,
          coverImageAltEn: alt.en || null,
          coverImageAltByAi: true,
          coverImageAltFailedAt: null,
        },
      })
    else
      await prisma.news.updateMany({
        where: sameCover,
        data: { coverImageAltFailedAt: new Date() },
      })
  })
}

// Runs after the request (after(), timer, CLI): pages are refreshed through the shared cache.
const result = async ({ written, failed, costUsd, stopped, touched }: Pass) => {
  if (touched.size) {
    const expired = await expirePublicDataNow(...touched).catch((error) => {
      console.error("Automatic alt text: cache refresh failed:", error)
      return true
    })
    if (!expired)
      console.warn("Automatic alt text: cached pages refresh within their revalidate window")
  }
  return { written, failed, costUsd, stopped } satisfies AltPassResult
}

const startPass = (options: PassOptions) => {
  const pass = newPass(options)
  if (!getAiStatus().enabled) pass.stopped = "ai-disabled"
  return pass
}

/** After a save: the event's own images, failed ones included when the editor asked. */
export const fillEventAlts = async (
  eventId: string,
  { retryFailed = false, ...options }: PassOptions & { retryFailed?: boolean } = {}
): Promise<AltPassResult> => {
  const pass = startPass(options)
  if (pass.stopped) return result(pass)
  const retryFailedBefore = retryFailed ? new Date() : new Date(Date.now() - ALT_RETRY_AFTER_MS)
  await describeEvent(pass, eventId, retryFailedBefore)
  return result(pass)
}

/** After an upload to "Retour en images". */
export const fillGalleryAlts = async (
  ids: string[],
  options: PassOptions = {}
): Promise<AltPassResult> => {
  if (!ids.length) return result(newPass(options))
  const pass = startPass(options)
  if (!pass.stopped) await describeGallery(pass, new Date(), ids)
  // Photos the pass could not reach show as missing their alt, not as waiting for the AI.
  await prisma.galleryPhoto.updateMany({
    where: { id: { in: ids }, altFr: "", altFailedAt: null },
    data: { altFailedAt: new Date() },
  })
  return result(pass)
}

/** After a news save without a cover text. */
export const fillNewsAlts = async (
  newsId: string,
  options: PassOptions = {}
): Promise<AltPassResult> => {
  const pass = startPass(options)
  if (!pass.stopped) await describeNews(pass, new Date(Date.now() - ALT_RETRY_AFTER_MS), [newsId])
  return result(pass)
}

/** What the editor's batch would visit: events, gallery photos and news covers without alt. */
export const countMissingAlts = async () => {
  const [events, gallery, news] = await Promise.all([
    prisma.event.count({ where: altSearchWhere(new Date()) }),
    prisma.galleryPhoto.count({ where: { altFr: "" } }),
    prisma.news.count({
      where: {
        coverImage: { not: null },
        AND: [{ NOT: { coverImage: "" } }, blankAlt("coverImageAltFr")],
      },
    }),
  ])
  return { events, gallery, news }
}

/**
 * Batch over existing images: events first (published, then most recent),
 * then the gallery and the news covers, until a cap is reached.
 */
export const fillMissingAlts = async ({
  maxEvents = MAX_ALT_EVENTS,
  retryFailed = false,
  includeOthers = true,
  ...options
}: PassOptions & {
  maxEvents?: number
  retryFailed?: boolean
  includeOthers?: boolean
} = {}): Promise<AltPassResult> => {
  const pass = startPass(options)
  if (pass.stopped) return result(pass)
  const retryFailedBefore = retryFailed ? new Date() : new Date(Date.now() - ALT_RETRY_AFTER_MS)
  const events = await prisma.event.findMany({
    where: altSearchWhere(retryFailedBefore),
    select: { id: true },
    orderBy: [{ published: "desc" }, { updatedAt: "desc" }],
    take: Math.min(maxEvents, MAX_ALT_EVENTS),
  })
  await runPool(events, pass, (event) => describeEvent(pass, event.id, retryFailedBefore))
  if (includeOthers && canContinue(pass)) await describeGallery(pass, retryFailedBefore)
  if (includeOthers && canContinue(pass)) await describeNews(pass, retryFailedBefore)
  return result(pass)
}

/** End of a Tourinsoft sync: the newest imports, within a few minutes. */
export const fillAltsAfterSync = async (): Promise<AltPassResult | null> => {
  try {
    return await fillMissingAlts({
      maxEvents: SYNC_ALT_EVENTS,
      includeOthers: false,
      timeBudgetMs: SYNC_TIME_BUDGET_MS,
    })
  } catch (error) {
    console.error("Automatic alt texts after the sync failed:", error)
    return null
  }
}
