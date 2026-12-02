import { createHash } from "node:crypto"
import { Prisma } from "@prisma/client"
import { toLocalDateInput } from "@/lib/admin/form-status"
import { getAiStatus } from "@/lib/ai/client"
import { prisma } from "@/lib/prisma"
import { getEditionSettings } from "@/lib/queries/edition"
import { detectDuplicates, duplicateIssue, isDuplicate } from "@/lib/quality/duplicates"
import { detectIssues } from "@/lib/quality/rules"
import type { DetectedIssue, QualityContext, QualityEventInput } from "@/lib/quality/types"

export const QUALITY_EVENT_SELECT = {
  id: true,
  titleFr: true,
  descriptionFr: true,
  location: true,
  city: true,
  postalCode: true,
  department: true,
  dateStart: true,
  dateEnd: true,
  timeStart: true,
  pricingType: true,
  pricingFr: true,
  email: true,
  phone: true,
  website: true,
  latitude: true,
  longitude: true,
  coverImage: true,
  coverImageAltFr: true,
  coverImageAltFailedAt: true,
  tourinsoftId: true,
  textsCorrectedAt: true,
  spellingCheck: true,
} satisfies Prisma.EventSelect

const DAY_MS = 24 * 60 * 60 * 1000

const hash = (fingerprint: string) => createHash("sha256").update(fingerprint).digest("hex")

export const loadQualityContext = async (): Promise<QualityContext> => {
  const { year, dateStart, dateEnd } = await getEditionSettings()
  return { edition: { year, dateStart, dateEnd }, aiAvailable: getAiStatus().enabled }
}

const issueData = (issue: DetectedIssue) => ({
  code: issue.code,
  field: issue.field,
  severity: issue.severity,
  messageFr: issue.messageFr,
  messageEn: issue.messageEn,
  suggestion: issue.suggestion ?? null,
  valueHash: hash(issue.fingerprint),
  relatedEventId: issue.relatedEventId ?? null,
})

const CLEARED_DISMISSAL = {
  dismissedAt: null,
  dismissedById: null,
  dismissedByName: null,
  dismissNote: null,
}

type StoredIssue = { id: string; key: string; valueHash: string; dismissedAt: Date | null }

// A dismissal survives re-detection, but not a change of the values it was about.
const upsertIssue = (
  tx: Prisma.TransactionClient,
  eventId: string,
  issue: DetectedIssue,
  stored: StoredIssue | undefined
) => {
  const data = issueData(issue)
  if (!stored) return tx.qualityIssue.create({ data: { eventId, key: issue.key, ...data } })
  return tx.qualityIssue.update({
    where: { id: stored.id },
    data: { ...data, ...(stored.valueHash === data.valueHash ? {} : CLEARED_DISMISSAL) },
  })
}

/**
 * Replaces the stored issues of one event with `detected`. The assistant's open
 * answers to a fixed issue (an alt text written by the automatic pass, a field
 * the editor typed) can no longer apply: they go stale with it.
 */
const saveIssues = async (eventId: string, detected: DetectedIssue[]) =>
  prisma.$transaction(async (tx) => {
    const stored = await tx.qualityIssue.findMany({
      where: { eventId },
      select: { id: true, key: true, valueHash: true, dismissedAt: true },
    })
    const byKey = new Map(stored.map((issue) => [issue.key, issue]))
    const keys = new Set(detected.map((issue) => issue.key))
    await tx.qualityIssue.deleteMany({
      where: { eventId, key: { notIn: [...keys] } },
    })
    await tx.qualityProposal.updateMany({
      where: { eventId, issueKey: { notIn: [...keys] }, status: { in: ["PROPOSED", "NOT_FOUND"] } },
      data: { status: "STALE" },
    })
    for (const issue of detected) await upsertIssue(tx, eventId, issue, byKey.get(issue.key))
  })

const sameNightCandidates = (event: QualityEventInput) =>
  prisma.event.findMany({
    where: {
      id: { not: event.id },
      department: event.department,
      dateStart: {
        gte: new Date(event.dateStart.getTime() - DAY_MS),
        lte: new Date(event.dateStart.getTime() + DAY_MS),
      },
    },
    select: QUALITY_EVENT_SELECT,
  })

// Duplicates are symmetric: the other event gets (or loses) its own issue too.
const syncPartnerIssues = async (event: QualityEventInput, partners: QualityEventInput[]) => {
  const key = `DUPLICATE:${event.id}`
  const partnerIds = partners.map((partner) => partner.id)
  await prisma.qualityIssue.deleteMany({ where: { key, eventId: { notIn: partnerIds } } })
  for (const partner of partners) {
    await prisma.$transaction(async (tx) => {
      const stored = await tx.qualityIssue.findUnique({
        where: { eventId_key: { eventId: partner.id, key } },
        select: { id: true, key: true, valueHash: true, dismissedAt: true },
      })
      await upsertIssue(tx, partner.id, duplicateIssue(partner, event), stored ?? undefined)
    })
  }
}

/** Re-runs every rule on one event and stores the result. */
export const refreshEventQuality = async (eventId: string): Promise<void> => {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: QUALITY_EVENT_SELECT,
  })
  if (!event) return
  const [context, candidates] = await Promise.all([
    loadQualityContext(),
    sameNightCandidates(event),
  ])
  const partners = candidates.filter((other) => isDuplicate(event, other))
  await saveIssues(eventId, [...detectIssues(event, context), ...detectDuplicates(event, partners)])
  await syncPartnerIssues(event, partners)
}

/**
 * Detection never blocks a save or a sync: a failure only leaves the stored
 * issues stale until the next save or a full rescan.
 */
export const refreshEventQualitySafely = async (eventId: string): Promise<void> => {
  try {
    await refreshEventQuality(eventId)
  } catch (error) {
    console.error(`Quality check of event ${eventId} failed:`, error)
  }
}

export const refreshEventsQualitySafely = async (eventIds: string[]): Promise<void> => {
  for (const eventId of eventIds) await refreshEventQualitySafely(eventId)
}

export type QualityScanResult = {
  events: number
  issues: number
  byCode: Record<string, number>
}

const nightKey = (event: QualityEventInput) =>
  `${event.department}|${toLocalDateInput(event.dateStart)}`

/** Checks every event: the backfill script and the admin "Relancer l'analyse" button. */
// An event deleted while a full scan runs can no longer hold issues.
const isDeletedEvent = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003"

export const refreshAllQuality = async (): Promise<QualityScanResult> => {
  const [context, events] = await Promise.all([
    loadQualityContext(),
    prisma.event.findMany({ select: QUALITY_EVENT_SELECT, orderBy: { id: "asc" } }),
  ])
  const nights = new Map<string, QualityEventInput[]>()
  for (const event of events) {
    nights.set(nightKey(event), [...(nights.get(nightKey(event)) ?? []), event])
  }
  const byCode: Record<string, number> = {}
  let issues = 0
  let checked = 0
  for (const event of events) {
    const detected = [
      ...detectIssues(event, context),
      ...detectDuplicates(event, nights.get(nightKey(event)) ?? []),
    ]
    try {
      await saveIssues(event.id, detected)
    } catch (error) {
      if (isDeletedEvent(error)) continue
      throw error
    }
    checked += 1
    issues += detected.length
    for (const issue of detected) byCode[issue.code] = (byCode[issue.code] ?? 0) + 1
  }
  return { events: checked, issues, byCode }
}
