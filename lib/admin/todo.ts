import type { Department, Prisma } from "@prisma/client"
import { withEvent } from "@/lib/events/with-event"
import { prisma } from "@/lib/prisma"
import type { AuthenticatedUser } from "@/lib/rbac"
import { isNationalUser, scopedDepartmentFilter } from "@/lib/department-scope"
import { QUALITY_RULES, isQualityRuleCode } from "@/lib/quality/rules"
import { HIGH_CONFIDENCE } from "@/lib/quality/agent/targets"
import { getLastTourinsoftRun } from "@/lib/tourinsoft/sync"
import { countPendingTextCorrections } from "@/lib/tourinsoft/text-correction"

type ScopedUser = Pick<AuthenticatedUser, "role" | "departments">

/** Items shown on the page per section; the rest is behind "Tout voir". */
export const TODO_ITEMS = 5

/** A sync older than this is reported, as it should run every night. */
const STALE_SYNC_MS = 26 * 60 * 60 * 1000

const DRAFT: Prisma.EventWhereInput = { published: false, publishedAt: null, unpublishedAt: null }

/** Errors visitors can see: an unpublished event is checked again before it is published. */
const visibleErrors = (event: Prisma.EventWhereInput): Prisma.QualityIssueWhereInput => ({
  severity: "ERROR",
  dismissedAt: null,
  event: { ...event, published: true },
})

/** Event-linked rows (issues, reviews, changes…) of the chosen and allowed departments. */
const related = (event: Prisma.EventWhereInput) => (Object.keys(event).length ? { event } : {})

const eventFilter = (user: ScopedUser, department?: Department) =>
  scopedDepartmentFilter(user, department)

/**
 * The counters of the "À traiter" queues: everything waiting for a person.
 * The sidebar shows their sum; checks to complete before the festival
 * (warnings) are not a queue and are left out.
 */
export const getTodoCounts = async (user: ScopedUser, department?: Department) => {
  const event = eventFilter(user, department)
  const national = isNationalUser(user)
  const [errors, reviews, changes, proposals, fundraising, drafts, textCorrections] =
    await Promise.all([
      prisma.qualityIssue.count({ where: visibleErrors(event) }),
      prisma.eventReview.count({ where: { status: "PENDING", ...related(event) } }),
      prisma.tourinsoftChange.count({ where: { status: "PENDING", ...related(event) } }),
      prisma.qualityProposal.count({ where: { status: "PROPOSED", ...related(event) } }),
      prisma.fundraisingSuggestion.count({ where: { status: "PENDING", ...related(event) } }),
      prisma.event.count({ where: { ...DRAFT, ...event } }),
      // The proofreading batch covers every department: national users only.
      national && !department ? countPendingTextCorrections() : 0,
    ])
  return {
    errors,
    reviews,
    changes,
    proposals,
    fundraising,
    drafts,
    textCorrections,
    // Proofreading is one batch button, not a queue of decisions: not in the total.
    total: errors + reviews + changes + proposals + fundraising + drafts,
  }
}

export type TodoCounts = Awaited<ReturnType<typeof getTodoCounts>>

const EVENT_SELECT = {
  id: true,
  titleFr: true,
  city: true,
  department: true,
  published: true,
} satisfies Prisma.EventSelect

/** A section that fails to load says so on the page without hiding the others. */
const orNull = <T>(query: Promise<T>): Promise<T | null> =>
  query.catch((error: unknown) => {
    console.error("To-do section failed to load:", error)
    return null
  })

/** The first items of each queue, and the warnings grouped by rule; null when a query failed. */
export const getTodoItems = async (user: ScopedUser, department?: Department) => {
  const event = eventFilter(user, department)
  const [errors, reviews, changes, proposals, confidentProposals, fundraising, drafts, warnings] =
    await Promise.all([
      orNull(
        prisma.qualityIssue.findMany({
          where: visibleErrors(event),
          orderBy: [{ detectedAt: "asc" }, { id: "asc" }],
          take: TODO_ITEMS,
          select: {
            id: true,
            code: true,
            field: true,
            messageFr: true,
            event: { select: EVENT_SELECT },
          },
        })
      ),
      orNull(
        prisma.eventReview.findMany({
          where: { status: "PENDING", ...related(event) },
          orderBy: { createdAt: "asc" },
          take: TODO_ITEMS,
          select: {
            id: true,
            authorName: true,
            rating: true,
            comment: true,
            aiVerdict: true,
            aiReason: true,
            aiConfidence: true,
            event: { select: EVENT_SELECT },
          },
        })
      ),
      orNull(
        prisma.tourinsoftChange.findMany({
          where: { status: "PENDING", ...related(event) },
          orderBy: [{ detectedAt: "asc" }, { id: "asc" }],
          take: TODO_ITEMS,
          select: {
            id: true,
            field: true,
            editorValue: true,
            upstreamValue: true,
            event: { select: EVENT_SELECT },
          },
        })
      ),
      orNull(
        prisma.qualityProposal.findMany({
          where: { status: "PROPOSED", ...related(event) },
          orderBy: [{ confidence: "desc" }, { createdAt: "asc" }, { id: "asc" }],
          take: TODO_ITEMS,
          select: {
            id: true,
            field: true,
            value: true,
            source: true,
            confidence: true,
            event: { select: EVENT_SELECT },
          },
        })
      ),
      orNull(
        prisma.qualityProposal.findMany({
          where: { status: "PROPOSED", confidence: { gte: HIGH_CONFIDENCE }, ...related(event) },
          orderBy: [{ confidence: "desc" }, { id: "asc" }],
          take: 200,
          select: { id: true },
        })
      ),
      orNull(
        prisma.fundraisingSuggestion.findMany({
          where: { status: "PENDING", ...related(event) },
          orderBy: [
            { reason: "asc" },
            { distanceKm: { sort: "asc", nulls: "last" } },
            { id: "asc" },
          ],
          take: TODO_ITEMS,
          select: {
            id: true,
            title: true,
            url: true,
            city: true,
            distanceKm: true,
            collectedPercent: true,
            event: { select: EVENT_SELECT },
          },
        })
      ),
      orNull(
        prisma.event.findMany({
          where: { ...DRAFT, ...event },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          take: TODO_ITEMS,
          select: { ...EVENT_SELECT, tourinsoftId: true, createdAt: true },
        })
      ),
      orNull(
        prisma.qualityIssue.groupBy({
          by: ["code"],
          where: { severity: "WARNING", dismissedAt: null, ...related(event) },
          _count: { _all: true },
        })
      ),
    ])
  return {
    errors: errors && withEvent(errors),
    reviews: reviews && withEvent(reviews),
    changes: changes && withEvent(changes),
    proposals: proposals && withEvent(proposals),
    confidentProposalIds: (confidentProposals ?? []).map((proposal) => proposal.id),
    fundraising: fundraising && withEvent(fundraising),
    drafts,
    warnings: warnings
      ?.filter((row) => isQualityRuleCode(row.code))
      .map((row) => ({
        code: row.code,
        labelFr: QUALITY_RULES[row.code as keyof typeof QUALITY_RULES].labelFr,
        count: row._count._all,
      }))
      .sort((a, b) => b.count - a.count),
  }
}

export type TodoItems = Awaited<ReturnType<typeof getTodoItems>>

/** One line about the Tourinsoft sync; an alert only when it failed or is late. */
export const getSyncLine = async (now = new Date()) => {
  const run = await getLastTourinsoftRun()
  if (!run) return { status: "never" as const, run: null }
  const late = now.getTime() - new Date(run.startedAt).getTime() > STALE_SYNC_MS
  const status =
    run.status === "FAILED" || run.status === "PARTIAL"
      ? ("alert" as const)
      : late && run.status !== "RUNNING"
        ? ("late" as const)
        : ("ok" as const)
  return { status, run }
}

export type SyncLine = Awaited<ReturnType<typeof getSyncLine>>
