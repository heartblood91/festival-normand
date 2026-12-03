import type { Category, Department, Prisma, PricingType } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { toLocalDateInput } from "@/lib/admin/form-status"
import { isAiConfigured, translateText } from "@/lib/ai/client"
import { persistPhotos, replacePhotosData } from "@/lib/tourinsoft/photos"
import {
  changedTrackedFields,
  encodeTracked,
  isLockField,
  isTrackedField,
  parseChildrenPrice,
  parsePhotos,
  sameTrackedValue,
  TRACKED_FIELDS,
  type FieldDecision,
  type TrackedField,
  type TrackedMarkers,
  type TrackedValues,
} from "@/lib/tourinsoft/tracked-fields"

// Not "use server": the sync and the guarded actions call these, never the browser.

/** Columns read to encode the tracked fields and their markers. */
export const TRACKED_SELECT = {
  titleFr: true,
  descriptionFr: true,
  location: true,
  city: true,
  postalCode: true,
  department: true,
  category: true,
  latitude: true,
  longitude: true,
  dateStart: true,
  dateEnd: true,
  timeStart: true,
  timeEnd: true,
  pricingFr: true,
  pricingType: true,
  childrenPricingType: true,
  childrenPriceMin: true,
  childrenPriceMax: true,
  organizer: true,
  email: true,
  phone: true,
  website: true,
  photos: {
    select: { id: true, url: true, sourceUrl: true, credit: true, title: true, order: true },
    orderBy: { order: "asc" },
  },
  editorEditedFields: true,
  pricingTypeSetByEditor: true,
  childrenPricingTypeSetByEditor: true,
  humanActionAt: true,
} satisfies Prisma.EventSelect

/** Name shown when the sync itself closes a change (the editor caught up). */
export const SYNC_RESOLVER = "Synchronisation Tourinsoft"

const nullable = (value: string) => value || null

const parsePin = (value: string) => {
  const [latitude, longitude] = value.split(",").map((part) => Number(part.trim()))
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? { latitude, longitude }
    : { latitude: null, longitude: null }
}

/** Event columns for a tracked field's display string (see encodeTracked). */
export const trackedFieldData = (
  field: TrackedField,
  value: string
): Prisma.EventUncheckedUpdateInput => {
  switch (field) {
    case "coordinates":
      return value ? parsePin(value) : { latitude: null, longitude: null }
    case "dateStart":
      return { dateStart: new Date(value) }
    case "dateEnd":
      return { dateEnd: value ? new Date(value) : null }
    case "department":
      return { department: value as Department }
    case "category":
      return { category: value as Category }
    case "childrenPrice":
      return parseChildrenPrice(value)
    case "photos":
      // Photos are downloaded first: see resolveTourinsoftChanges.
      return {}
    case "pricingType":
      return { pricingType: value as PricingType }
    case "childrenPricingType":
      return { childrenPricingType: value as PricingType }
    case "titleFr":
    case "descriptionFr":
    case "location":
    case "city":
    case "postalCode":
      return { [field]: value }
    default:
      return { [field]: nullable(value) }
  }
}

/** Saves the sync's pending changes and closes those the editor already matches. */
export const recordUpstreamDecisions = async (
  eventId: string,
  decisions: FieldDecision[],
  detectedAt: Date = new Date()
) => {
  const relevant = decisions.filter(
    (decision) => decision.action === "pending" || decision.action === "in-sync"
  )
  if (!relevant.length) return
  const open = await prisma.tourinsoftChange.findMany({
    where: { eventId, status: "PENDING", field: { in: relevant.map((d) => d.field) } },
    select: { id: true, field: true },
  })
  const openByField = new Map(open.map((change) => [change.field, change.id]))
  for (const decision of relevant) {
    const openId = openByField.get(decision.field)
    if (decision.action === "in-sync") {
      if (!openId) continue
      await prisma.tourinsoftChange.update({
        where: { id: openId },
        data: { status: "ACCEPTED", resolvedAt: detectedAt, resolvedByName: SYNC_RESOLVER },
      })
      continue
    }
    const values = {
      editorValue: decision.editorValue,
      upstreamValue: decision.upstreamValue,
      detectedAt,
    }
    // A newer upstream value replaces the one waiting; the first known value stays.
    if (openId) {
      await prisma.tourinsoftChange.update({ where: { id: openId }, data: values })
    } else {
      await prisma.tourinsoftChange.create({
        data: { eventId, field: decision.field, previousValue: decision.previousValue, ...values },
      })
    }
  }
}

// The form shows stored dates as their Paris day (formatDateForInput): a date is
// touched when the submitted day differs from that.
const formDay = (date: Date | null) => (date ? toLocalDateInput(date) : "")

/**
 * Markers after an admin save: every tracked field the editor changed becomes
 * theirs. A change that now equals the waiting Tourinsoft value settles it, and
 * the field follows the feed again; otherwise the waiting change shows the new
 * editor value. Pricing types keep their own locks. Call `commit` once the
 * event is saved.
 */
export const planEditorSave = async ({
  eventId,
  current,
  next,
  submittedDays,
}: {
  eventId: string
  current: TrackedValues & TrackedMarkers
  next: TrackedValues
  submittedDays: { dateStart: string; dateEnd: string }
}) => {
  const before = encodeTracked(current)
  const after = encodeTracked(next)
  const touched: Partial<Record<TrackedField, boolean>> = {
    dateStart: submittedDays.dateStart !== formDay(current.dateStart),
    dateEnd: submittedDays.dateEnd !== formDay(current.dateEnd),
  }
  const changed = changedTrackedFields(before, after)
    .filter((field) => !(field in touched))
    .concat(TRACKED_FIELDS.filter((field) => touched[field]))
  const open = changed.length
    ? await prisma.tourinsoftChange.findMany({
        where: { eventId, status: "PENDING", field: { in: changed } },
        select: { id: true, field: true, upstreamValue: true },
      })
    : []
  const settled = open.filter(
    (change) =>
      isTrackedField(change.field) &&
      sameTrackedValue(change.field, after[change.field], change.upstreamValue ?? "")
  )
  const settledFields = new Set(settled.map((change) => change.field))
  const edited = new Set(current.editorEditedFields)
  for (const field of changed) {
    if (isLockField(field)) continue
    if (settledFields.has(field)) edited.delete(field)
    else edited.add(field)
  }
  const commit = async (editor: { id: string; name: string }) => {
    for (const change of open) {
      await prisma.tourinsoftChange.update({
        where: { id: change.id },
        data: settledFields.has(change.field)
          ? {
              status: "ACCEPTED",
              resolvedAt: new Date(),
              resolvedById: editor.id,
              resolvedByName: editor.name,
            }
          : { editorValue: isTrackedField(change.field) ? after[change.field] : null },
      })
    }
  }
  return { editorEditedFields: [...edited], changed, commit }
}

/**
 * Records an editor's first action on events (edit, publication, quality fix,
 * proposal or Tourinsoft decision…). From then on every Tourinsoft change to a
 * tracked field waits for an editor's choice. Later actions keep the first date.
 */
export const markHumanAction = async (eventIds: string | string[], at: Date = new Date()) => {
  const ids = [...new Set(typeof eventIds === "string" ? [eventIds] : eventIds)]
  if (!ids.length) return
  await prisma.event.updateMany({
    where: { id: { in: ids }, humanActionAt: null },
    data: { humanActionAt: at },
  })
}

/**
 * An editor set a tracked field outside the form (bulk action), as `planEditorSave`
 * does for a save: a waiting Tourinsoft change now equal to it is settled, any
 * other one shows the new editor value.
 */
export const settleEditorValue = async (
  eventIds: string[],
  field: TrackedField,
  value: string,
  editor: { id: string; name: string }
) => {
  if (!eventIds.length) return
  const open = await prisma.tourinsoftChange.findMany({
    where: { eventId: { in: eventIds }, field, status: "PENDING" },
    select: { id: true, upstreamValue: true },
  })
  const settled = open.filter((change) =>
    sameTrackedValue(field, value, change.upstreamValue ?? "")
  )
  const waiting = open.filter((change) => !settled.includes(change))
  if (settled.length) {
    await prisma.tourinsoftChange.updateMany({
      where: { id: { in: settled.map((change) => change.id) } },
      data: {
        status: "ACCEPTED",
        resolvedAt: new Date(),
        resolvedById: editor.id,
        resolvedByName: editor.name,
      },
    })
  }
  if (waiting.length) {
    await prisma.tourinsoftChange.updateMany({
      where: { id: { in: waiting.map((change) => change.id) } },
      data: { editorValue: value },
    })
  }
}

/** Marks fields changed outside the form (quality fixes, AI proposals) as the editor's. */
export const markEditorEdited = async (eventId: string, fields: string[]) => {
  await markHumanAction(eventId)
  const tracked = fields.filter(isTrackedField).filter((field) => !isLockField(field))
  if (!tracked.length) return
  const { editorEditedFields } = await prisma.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { editorEditedFields: true },
  })
  const next = [...new Set([...editorEditedFields, ...tracked])]
  if (next.length === editorEditedFields.length) return
  await prisma.event.update({ where: { id: eventId }, data: { editorEditedFields: next } })
}

export type ChangeDecision = "accept" | "keep"

// Tourinsoft is French-only: an accepted French text gets a fresh English copy.
const translated = async (text: string): Promise<string | null> => {
  if (!text || !isAiConfigured()) return null
  try {
    return await translateText(text, "fr", "en")
  } catch (error) {
    console.error("Tourinsoft change translation failed:", error)
    return null
  }
}

/** Event columns written when an editor accepts the Tourinsoft value. */
const acceptedData = async (
  field: TrackedField,
  value: string,
  editorEditedFields: string[]
): Promise<Prisma.EventUncheckedUpdateInput> => {
  const base = trackedFieldData(field, value)
  if (field === "pricingType") return { ...base, pricingTypeSetByEditor: false }
  if (field === "childrenPricingType") return { ...base, childrenPricingTypeSetByEditor: false }
  const editorEdited = editorEditedFields.filter((name) => name !== field)
  if (field === "titleFr") {
    // The raw upstream text, like a fresh import: the proofreading batch picks it up.
    return {
      ...base,
      sourceTitleFr: value,
      textsCorrectedAt: null,
      editorEditedFields: editorEdited,
      ...(isAiConfigured() ? { titleEn: await translated(value) } : {}),
    }
  }
  if (field === "descriptionFr") {
    return {
      ...base,
      sourceDescriptionFr: value,
      textsCorrectedAt: null,
      editorEditedFields: editorEdited,
      ...(isAiConfigured() ? { descriptionEn: await translated(value) } : {}),
    }
  }
  if (field === "pricingFr") {
    return {
      ...base,
      editorEditedFields: editorEdited,
      ...(isAiConfigured() ? { pricingEn: await translated(value) } : {}),
    }
  }
  return { ...base, editorEditedFields: editorEdited }
}

/**
 * Photos of an accepted change, downloaded now: the sync left them on Tourinsoft.
 * Null when none could be downloaded: the change stays pending for a later try.
 */
const acceptedPhotos = async (eventId: string, value: string) => {
  const photos = parsePhotos(value)
  const persisted = await persistPhotos(photos)
  if (photos.length && !persisted.length) return null
  const current = await prisma.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { coverImage: true, photos: { select: { url: true } } },
  })
  return replacePhotosData(persisted, current)
}

/**
 * Applies an editor's choice to pending changes. Accepting writes the Tourinsoft
 * value and hands the field back to the sync; keeping leaves the editor's value,
 * and the sync stays quiet until Tourinsoft changes the field again. Either way
 * the event now has an editor's action: later Tourinsoft changes wait for a choice.
 */
export const resolveTourinsoftChanges = async (
  ids: string[],
  decision: ChangeDecision,
  editor: { id: string; name: string }
) => {
  const changes = await prisma.tourinsoftChange.findMany({
    where: { id: { in: ids }, status: "PENDING" },
    select: { id: true, eventId: true, field: true, upstreamValue: true },
    orderBy: { createdAt: "asc" },
  })
  const resolved = {
    resolvedAt: new Date(),
    resolvedById: editor.id,
    resolvedByName: editor.name,
  }
  const events = new Map<string, { slug: string; published: boolean }>()
  const failed: string[] = []
  for (const change of changes) {
    if (decision === "accept" && isTrackedField(change.field)) {
      const value = change.upstreamValue ?? ""
      const photos = change.field === "photos" ? await acceptedPhotos(change.eventId, value) : {}
      if (!photos) {
        failed.push(change.id)
        continue
      }
      const { editorEditedFields } = await prisma.event.findUniqueOrThrow({
        where: { id: change.eventId },
        select: { editorEditedFields: true },
      })
      const data = { ...(await acceptedData(change.field, value, editorEditedFields)), ...photos }
      const [event] = await prisma.$transaction([
        prisma.event.update({
          where: { id: change.eventId },
          data,
          select: { slug: true, published: true },
        }),
        prisma.tourinsoftChange.update({
          where: { id: change.id },
          data: { status: "ACCEPTED", ...resolved },
        }),
      ])
      events.set(change.eventId, event)
    } else {
      const [, event] = await prisma.$transaction([
        prisma.tourinsoftChange.update({
          where: { id: change.id },
          data: { status: "KEPT", ...resolved },
        }),
        prisma.event.findUniqueOrThrow({
          where: { id: change.eventId },
          select: { slug: true, published: true },
        }),
      ])
      events.set(change.eventId, event)
    }
  }
  await markHumanAction([...events.keys()], resolved.resolvedAt)
  return { count: changes.length - failed.length, failed: failed.length, events }
}
