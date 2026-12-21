"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"
import type { Department, Prisma, QualitySeverity } from "@prisma/client"
import { getAiStatus } from "@/lib/ai/client"
import {
  countMissingAlts,
  defaultAltMaxCostUsd,
  fillMissingAlts,
  MAX_ALT_EVENTS,
} from "@/lib/images/auto-alt"
import { prisma } from "@/lib/prisma"
import { requireRole, type AuthenticatedUser } from "@/lib/rbac"
import {
  actionErrorMessage,
  isNationalUser,
  relatedEventScopeWhere,
  requireNational,
  requireRowsInScope,
  scopedDepartmentFilter,
} from "@/lib/department-scope"
import { withEvent } from "@/lib/events/with-event"
import { expirePublicData, revalidatePublic } from "@/lib/revalidate-public"
import { isSuggestionField, SEVERITIES, suggestionData } from "@/lib/quality/fields"
import { detectIssues } from "@/lib/quality/rules"
import { pendingSpelling } from "@/lib/quality/spelling"
import { appliedSpellingCheck, retranslateCorrectedTexts } from "@/lib/quality/spelling-review"
import { loadQualityContext, refreshAllQuality, refreshEventQuality } from "@/lib/quality/store"
import { markEditorEdited, markHumanAction } from "@/lib/tourinsoft/changes"

export type QualityActionResult = { success: boolean; message: string }

export type QualityState = "open" | "dismissed" | "all"

export type QualityFilters = {
  severity?: QualitySeverity
  code?: string
  department?: Department
  state: QualityState
  published?: boolean
  page: number
}

const PAGE_SIZE = 50
// One request cannot dismiss or fix more than a page or two.
const MAX_BULK = 200
const MAX_NOTE_LENGTH = 500

const ISSUE_SELECT = {
  id: true,
  code: true,
  key: true,
  field: true,
  severity: true,
  messageFr: true,
  suggestion: true,
  relatedEventId: true,
  dismissedAt: true,
  dismissedByName: true,
  dismissNote: true,
  detectedAt: true,
} satisfies Prisma.QualityIssueSelect

// Most serious first; the enum order is ERROR, WARNING, INFO.
const ISSUE_ORDER: Prisma.QualityIssueOrderByWithRelationInput[] = [
  { severity: "asc" },
  { code: "asc" },
]

export const getEventQualityIssues = async (eventId: string) => {
  const user = await requireRole("EDITOR")
  return prisma.qualityIssue.findMany({
    where: { eventId, ...relatedEventScopeWhere(user) },
    orderBy: ISSUE_ORDER,
    select: ISSUE_SELECT,
  })
}

export type EventQualityIssue = Awaited<ReturnType<typeof getEventQualityIssues>>[number]

const stateWhere = (state: QualityState): Prisma.QualityIssueWhereInput =>
  state === "open"
    ? { dismissedAt: null }
    : state === "dismissed"
      ? { dismissedAt: { not: null } }
      : {}

// A local editor only sees the issues of their departments, whatever the filter says.
const eventWhere = (
  { department, published }: QualityFilters,
  user: AuthenticatedUser
): Prisma.QualityIssueWhereInput => {
  const event: Prisma.EventWhereInput = {
    ...scopedDepartmentFilter(user, department),
    ...(published === undefined ? {} : { published }),
  }
  return Object.keys(event).length ? { event } : {}
}

// The client sends issue ids: each one must belong to an event of the user's departments.
const requireIssuesInScope = (user: AuthenticatedUser, ids: string[]) =>
  requireRowsInScope(user, (outside) =>
    prisma.qualityIssue.count({ where: { id: { in: ids }, event: outside } })
  )

export const getQualityOverview = async (filters: QualityFilters) => {
  const user = await requireRole("EDITOR")
  // The counts ignore the severity and rule filters, so each option shows its own total.
  const scope: Prisma.QualityIssueWhereInput = {
    ...stateWhere(filters.state),
    ...eventWhere(filters, user),
  }
  const where: Prisma.QualityIssueWhereInput = {
    ...scope,
    ...(filters.severity ? { severity: filters.severity } : {}),
    ...(filters.code ? { code: filters.code } : {}),
  }
  const [total, issues, bySeverity, byCode, events, lastScan] = await Promise.all([
    prisma.qualityIssue.count({ where }),
    prisma.qualityIssue.findMany({
      where,
      orderBy: [...ISSUE_ORDER, { event: { titleFr: "asc" } }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        ...ISSUE_SELECT,
        event: {
          select: { id: true, titleFr: true, city: true, department: true, published: true },
        },
      },
    }),
    prisma.qualityIssue.groupBy({ by: ["severity"], where: scope, _count: { _all: true } }),
    prisma.qualityIssue.groupBy({ by: ["code"], where: scope, _count: { _all: true } }),
    prisma.qualityIssue.findMany({ where, distinct: ["eventId"], select: { eventId: true } }),
    prisma.qualityIssue.aggregate({ _max: { updatedAt: true } }),
  ])
  const severityTotals = Object.fromEntries(SEVERITIES.map((severity) => [severity, 0])) as Record<
    QualitySeverity,
    number
  >
  for (const row of bySeverity) severityTotals[row.severity] = row._count._all
  return {
    issues: withEvent(issues),
    total,
    page: filters.page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    eventCount: events.length,
    severityTotals,
    codeTotals: Object.fromEntries(byCode.map((row) => [row.code, row._count._all])) as Record<
      string,
      number
    >,
    lastScanAt: lastScan._max.updatedAt,
  }
}

export const countOpenQualityIssues = async () => {
  const user = await requireRole("EDITOR")
  return prisma.qualityIssue.count({
    where: { dismissedAt: null, ...relatedEventScopeWhere(user) },
  })
}

export type QualityOverview = Awaited<ReturnType<typeof getQualityOverview>>
export type QualityOverviewIssue = QualityOverview["issues"][number]

const revalidateQuality = (eventIds: string[] = []) => {
  revalidatePath("/[locale]/admin/qualite", "page")
  for (const id of eventIds) revalidatePath(`/[locale]/admin/events/${id}/edit`, "page")
}

const validIds = (ids: string[]) =>
  Array.isArray(ids) &&
  ids.length > 0 &&
  ids.length <= MAX_BULK &&
  ids.every((id) => typeof id === "string")

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

export const dismissQualityIssues = async (
  ids: string[],
  note?: string
): Promise<QualityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!validIds(ids)) return { success: false, message: "Aucun signalement sélectionné." }
    await requireIssuesInScope(user, ids)
    const cleanNote = note?.trim().slice(0, MAX_NOTE_LENGTH) || null
    const issues = await prisma.qualityIssue.findMany({
      where: { id: { in: ids }, dismissedAt: null },
      select: { id: true, eventId: true },
    })
    await prisma.qualityIssue.updateMany({
      where: { id: { in: issues.map((issue) => issue.id) } },
      data: {
        dismissedAt: new Date(),
        dismissedById: user.id,
        dismissedByName: user.name,
        dismissNote: cleanNote,
      },
    })
    await markHumanAction(issues.map((issue) => issue.eventId))
    revalidateQuality(issues.map((issue) => issue.eventId))
    return {
      success: true,
      message: `${plural(issues.length, "signalement ignoré", "signalements ignorés")}.`,
    }
  } catch (error) {
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}

export const restoreQualityIssues = async (ids: string[]): Promise<QualityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!validIds(ids)) return { success: false, message: "Aucun signalement sélectionné." }
    await requireIssuesInScope(user, ids)
    const issues = await prisma.qualityIssue.findMany({
      where: { id: { in: ids }, dismissedAt: { not: null } },
      select: { id: true, eventId: true },
    })
    await prisma.qualityIssue.updateMany({
      where: { id: { in: issues.map((issue) => issue.id) } },
      data: { dismissedAt: null, dismissedById: null, dismissedByName: null, dismissNote: null },
    })
    await markHumanAction(issues.map((issue) => issue.eventId))
    revalidateQuality(issues.map((issue) => issue.eventId))
    return {
      success: true,
      message: `${plural(issues.length, "signalement rétabli", "signalements rétablis")}.`,
    }
  } catch (error) {
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}

/**
 * Applies the stored suggestion of each issue. The value comes from the engine,
 * re-run on the current event, never from the client; titles are left to the
 * edit form since their English translation must follow.
 */
// The corrected copy replaces the French texts only while they are the ones the AI read.
const applySpelling = async (
  event: Parameters<typeof pendingSpelling>[0] & { id: string },
  userId: string
) => {
  const corrected = pendingSpelling(event)
  if (!corrected) return false
  const before = { titleFr: event.titleFr, descriptionFr: event.descriptionFr }
  const { count } = await prisma.event.updateMany({
    where: { id: event.id, ...before },
    data: { ...corrected, spellingCheck: appliedSpellingCheck(corrected) },
  })
  if (!count) return false
  await markEditorEdited(event.id, ["titleFr", "descriptionFr"])
  // The English copy was translated from the uncorrected text.
  after(async () => {
    try {
      await retranslateCorrectedTexts(event.id, before, corrected, { userId })
    } catch (error) {
      console.error(`Retranslation of event ${event.id} failed:`, error)
    }
  })
  return true
}

type IssueToApply = {
  key: string
  field: string
  event: Prisma.EventGetPayload<object>
}

// Re-runs the rules on each event and applies only the suggestion they still make.
const applyIssues = async (
  issues: IssueToApply[],
  context: Awaited<ReturnType<typeof loadQualityContext>>,
  user: AuthenticatedUser,
  touched: { eventIds: Set<string>; slugs: Set<string> }
) => {
  let applied = 0
  for (const { key, field, event } of issues) {
    const current = detectIssues(event, context).find((issue) => issue.key === key)
    if (!current?.suggestion) continue
    if (key === "TEXT_SPELLING") {
      if (!(await applySpelling(event, user.id))) continue
    } else {
      if (!isSuggestionField(field) || field === "titleFr") continue
      await prisma.event.update({
        where: { id: event.id },
        data: suggestionData(field, current.suggestion),
      })
      // An editor's fix: the Tourinsoft sync must not undo it.
      await markEditorEdited(event.id, [field])
    }
    await refreshEventQuality(event.id)
    applied++
    touched.eventIds.add(event.id)
    if (event.published) touched.slugs.add(event.slug)
  }
  return applied
}

const revalidateApplied = ({ eventIds, slugs }: { eventIds: Set<string>; slugs: Set<string> }) => {
  if (slugs.size) {
    expirePublicData("events")
    revalidatePublic("/evenements", ...[...slugs].map((slug) => `/evenement/${slug}`), "/")
  }
  revalidateQuality([...eventIds])
}

const appliedMessage = (applied: number, skipped: number) =>
  `${plural(applied, "correction appliquée", "corrections appliquées")}.` +
  (skipped ? ` ${plural(skipped, "signalement", "signalements")} sans correction automatique.` : "")

export const applyQualitySuggestions = async (ids: string[]): Promise<QualityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!validIds(ids)) return { success: false, message: "Aucun signalement sélectionné." }
    await requireIssuesInScope(user, ids)
    const [issues, context] = await Promise.all([
      prisma.qualityIssue.findMany({
        where: { id: { in: ids }, suggestion: { not: null } },
        select: { key: true, field: true, event: true },
      }),
      loadQualityContext(),
    ])
    const touched = { eventIds: new Set<string>(), slugs: new Set<string>() }
    const applied = await applyIssues(issues, context, user, touched)
    revalidateApplied(touched)
    return { success: applied > 0, message: appliedMessage(applied, ids.length - applied) }
  } catch (error) {
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}

// "Tout corriger" stops there; the editor clicks again for the rest.
const MAX_MATCHING = 1000

/**
 * Applies the suggestions of every open issue of one rule matching the list filters,
 * across all pages. Same engine-recomputed values as the selection action.
 */
export const applyQualitySuggestionsMatching = async (
  filters: Omit<QualityFilters, "page" | "state">
): Promise<QualityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!filters.code) return { success: false, message: "Choisissez d'abord une règle." }
    const where: Prisma.QualityIssueWhereInput = {
      dismissedAt: null,
      suggestion: { not: null },
      code: filters.code,
      ...(filters.severity ? { severity: filters.severity } : {}),
      ...eventWhere({ ...filters, state: "open", page: 1 }, user),
    }
    const context = await loadQualityContext()
    const touched = { eventIds: new Set<string>(), slugs: new Set<string>() }
    let applied = 0
    let seen = 0
    let cursor: string | undefined
    while (seen < MAX_MATCHING) {
      const issues = await prisma.qualityIssue.findMany({
        where: { ...where, ...(cursor ? { id: { gt: cursor } } : {}) },
        orderBy: { id: "asc" },
        take: MAX_BULK,
        select: { id: true, key: true, field: true, event: true },
      })
      if (!issues.length) break
      seen += issues.length
      cursor = issues[issues.length - 1].id
      applied += await applyIssues(issues, context, user, touched)
    }
    revalidateApplied(touched)
    return { success: applied > 0, message: appliedMessage(applied, seen - applied) }
  } catch (error) {
    return { success: false, message: actionErrorMessage(error) }
  }
}

export const rescanQuality = async (): Promise<QualityActionResult> => {
  try {
    await requireRole("EDITOR")
    const { events, issues } = await refreshAllQuality()
    revalidateQuality()
    return {
      success: true,
      message: `Analyse terminée : ${plural(issues, "signalement", "signalements")} sur ${plural(events, "événement", "événements")}.`,
    }
  } catch (error) {
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}

// One batch per server process; a second click while it runs is refused.
let altBatchRunning = false

export const getMissingAltSummary = async () => {
  const user = await requireRole("EDITOR")
  const counts = await countMissingAlts()
  return {
    ...counts,
    aiEnabled: getAiStatus().enabled,
    running: altBatchRunning,
    // The batch covers every department: local editors describe their images one by one.
    national: isNationalUser(user),
  }
}

/** Has the AI describe the images still without text alternative, failed ones included. */
export const generateMissingAlts = async (): Promise<QualityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    requireNational(user)
    const ai = getAiStatus()
    if (!ai.enabled) {
      return {
        success: false,
        message:
          "L'IA n'est pas disponible sur ce serveur : les textes alternatifs manquants restent signalés.",
      }
    }
    if (altBatchRunning) {
      return { success: false, message: "Une génération de textes alternatifs est déjà en cours." }
    }
    const { events, gallery, news } = await countMissingAlts()
    if (events + gallery + news === 0) {
      return { success: true, message: "Toutes les images ont un texte alternatif." }
    }
    altBatchRunning = true
    after(async () => {
      try {
        await fillMissingAlts({ userId: user.id, retryFailed: true })
      } catch (error) {
        console.error("[quality] missing alt batch failed", error)
      } finally {
        altBatchRunning = false
      }
    })
    const parts = [
      events ? plural(events, "fiche", "fiches") : "",
      gallery ? plural(gallery, "photo de galerie", "photos de galerie") : "",
      news ? plural(news, "actualité", "actualités") : "",
    ].filter(Boolean)
    return {
      success: true,
      message: `Génération lancée pour ${parts.join(", ")} (au plus ${MAX_ALT_EVENTS} fiches et ${defaultAltMaxCostUsd()} $ par lot). Rechargez la page dans quelques minutes.`,
    }
  } catch (error) {
    altBatchRunning = false
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}
