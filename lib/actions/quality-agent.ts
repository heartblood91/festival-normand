"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { Prisma, type Department, type QualityProposalStatus } from "@prisma/client"
import { getAiModel, isAiConfigured } from "@/lib/ai/client"
import { withEvent } from "@/lib/events/with-event"
import { prisma } from "@/lib/prisma"
import { requireRole, type AuthenticatedUser } from "@/lib/rbac"
import {
  actionErrorMessage,
  relatedEventScopeWhere,
  requireEventsInScope,
  requireNational,
  requireRowsInScope,
  scopedDepartmentFilter,
} from "@/lib/department-scope"
import { expirePublicData, revalidatePublic } from "@/lib/revalidate-public"
import { acceptProposals, rejectProposals } from "@/lib/quality/agent/apply"
import {
  AGENT_TARGETS,
  AGENT_CODES,
  HIGH_CONFIDENCE,
  PROPOSAL_FIELDS,
} from "@/lib/quality/agent/targets"
import {
  createRun,
  isRunAlive,
  MAX_RUN_EVENTS,
  processRun,
  reviveRun,
  runForEvent,
} from "@/lib/quality/agent/runner"

export type AgentActionResult = { success: boolean; message: string; runId?: string }

const PAGE_SIZE = 50
// One request cannot decide more than a page or two.
const MAX_BULK = 200

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

const formatCost = (usd: number) =>
  `${usd.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} $`

const failure = (error: unknown): AgentActionResult => ({
  success: false,
  message: actionErrorMessage(error),
})

// The client sends proposal ids: each one must belong to an event of the user's departments.
const requireProposalsInScope = (user: AuthenticatedUser, ids: string[]) =>
  requireRowsInScope(user, (outside) =>
    prisma.qualityProposal.count({ where: { id: { in: ids }, event: outside } })
  )

const validIds = (ids: string[]) =>
  Array.isArray(ids) &&
  ids.length > 0 &&
  ids.length <= MAX_BULK &&
  ids.every((id) => typeof id === "string")

const revalidateAdmin = (eventIds: string[] = []) => {
  revalidatePath("/[locale]/admin/qualite", "page")
  for (const id of eventIds) revalidatePath(`/[locale]/admin/events/${id}/edit`, "page")
}

const NO_KEY_MESSAGE =
  "L'IA n'est pas disponible sur ce serveur : seules les communes et codes postaux sont cherchés dans la liste officielle."

/** Model names are provider details: only admins read them. */
const modelFor = (user: AuthenticatedUser, model: string | null) =>
  user.role === "ADMIN" ? model : null

/** Whether the AI part can run, and with which model, for the panels' explanations. */
export const getAgentSettings = async () => {
  const user = await requireRole("EDITOR")
  return { aiConfigured: isAiConfigured(), model: modelFor(user, getAiModel()) ?? "" }
}

export type AgentSettings = Awaited<ReturnType<typeof getAgentSettings>>

const PROPOSAL_SELECT = {
  id: true,
  issueKey: true,
  issueCode: true,
  field: true,
  value: true,
  valueEn: true,
  source: true,
  sourceQuote: true,
  confidence: true,
  rationale: true,
  model: true,
  status: true,
  createdAt: true,
} satisfies Prisma.QualityProposalSelect

const fieldOrder = (field: string) => PROPOSAL_FIELDS.indexOf(field as never)

/** Open proposals and "introuvable" answers of one event, in form order. */
export const getEventProposals = async (eventId: string) => {
  const user = await requireRole("EDITOR")
  const proposals = await prisma.qualityProposal.findMany({
    where: { eventId, status: { in: ["PROPOSED", "NOT_FOUND"] }, ...relatedEventScopeWhere(user) },
    select: PROPOSAL_SELECT,
  })
  return proposals
    .map((proposal) => ({ ...proposal, model: modelFor(user, proposal.model) }))
    .sort((a, b) => fieldOrder(a.field) - fieldOrder(b.field))
}

export type EventProposal = Awaited<ReturnType<typeof getEventProposals>>[number]

/** Searches one event now, from its edit page; "introuvable" answers are tried again. */
export const proposeForEvent = async (eventId: string): Promise<AgentActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (typeof eventId !== "string" || !eventId) {
      return { success: false, message: "Événement introuvable." }
    }
    await requireEventsInScope(user, [eventId])
    const { result, totals } = await runForEvent(eventId, user)
    revalidateAdmin([eventId])
    if (!result) return { success: false, message: "La recherche a échoué. Réessayez plus tard." }
    const parts = [
      `${plural(result.proposals, "proposition", "propositions")}, ${plural(result.notFound, "valeur introuvable", "valeurs introuvables")}`,
    ]
    if (totals.usage.aiCalls) {
      parts.push(
        `${plural(totals.usage.aiCalls, "appel", "appels")} IA (${formatCost(totals.usage.costUsd)})`
      )
    }
    if (result.aiSkipped) parts.push(NO_KEY_MESSAGE)
    if (result.errors.length) parts.push(result.errors.join(" "))
    return {
      success: result.errors.length === 0,
      message:
        result.proposals + result.notFound + result.aiSkipped + result.errors.length
          ? `${parts.map((part) => part.replace(/\.$/, "")).join(". ")}.`
          : "Rien à chercher : les signalements de cette fiche ont déjà une réponse ou ne relèvent pas de l'assistant.",
    }
  } catch (error) {
    return failure(error)
  }
}

export type AgentRunFilters = { code?: string; department?: Department }

// Rules whose own suggestion is applied in one click: no search needed.
const SUGGESTED_CODES = AGENT_CODES.filter((code) => AGENT_TARGETS[code].unlessSuggested)

/**
 * Events with an open issue the assistant can answer and no answer yet: what a
 * run visits, published events and the nearest dates first.
 */
const eventsToSearch = async ({ code, department }: AgentRunFilters, limit: number) => {
  const codes = (code ? [code] : AGENT_CODES).filter(
    (candidate) =>
      AGENT_CODES.includes(candidate) && (isAiConfigured() || AGENT_TARGETS[candidate].communes)
  )
  if (!codes.length) return []
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT e.id
    FROM events e
    WHERE EXISTS (
      SELECT 1 FROM quality_issues qi
      WHERE qi.event_id = e.id
        AND qi.dismissed_at IS NULL
        AND qi.code IN (${Prisma.join(codes)})
        AND NOT (qi.code IN (${Prisma.join(SUGGESTED_CODES)}) AND qi.suggestion IS NOT NULL)
        AND NOT EXISTS (
          SELECT 1 FROM quality_proposals qp
          WHERE qp.event_id = qi.event_id
            AND qp.issue_key = qi.key
            AND qp.status IN ('PROPOSED', 'NOT_FOUND', 'REJECTED')
        )
    )
    ${department ? Prisma.sql`AND e.department = ${department}::"Department"` : Prisma.empty}
    ORDER BY e.published DESC, e.date_start ASC, e.id ASC
    LIMIT ${limit}`
  return rows.map((row) => row.id)
}

export const countEventsToSearch = async (filters: AgentRunFilters) => {
  const user = await requireRole("EDITOR")
  // Batch runs cover every department: local editors search event by event.
  requireNational(user)
  return (await eventsToSearch(filters, 10_000)).length
}

/** Starts a background run over the events of the current filters, a hundred at most. */
export const startAgentRun = async (filters: AgentRunFilters): Promise<AgentActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    requireNational(user)
    const running = await prisma.qualityAgentRun.findFirst({
      where: { status: "RUNNING", batch: true },
      orderBy: { startedAt: "desc" },
    })
    if (running && isRunAlive(running)) {
      return { success: false, message: "Une recherche est déjà en cours.", runId: running.id }
    }
    const eventIds = await eventsToSearch(filters, MAX_RUN_EVENTS)
    if (!eventIds.length) {
      return { success: false, message: "Aucune fiche à examiner avec ces filtres." }
    }
    const run = await createRun(eventIds, user)
    after(() => processRun(run.id, run.workerToken ?? ""))
    revalidateAdmin()
    return {
      success: true,
      message:
        `Recherche lancée sur ${plural(eventIds.length, "fiche", "fiches")}.` +
        (isAiConfigured() ? "" : ` ${NO_KEY_MESSAGE}`),
      runId: run.id,
    }
  } catch (error) {
    return failure(error)
  }
}

const RUN_SELECT = {
  id: true,
  status: true,
  eventIds: true,
  processedIds: true,
  proposalCount: true,
  notFoundCount: true,
  failureCount: true,
  aiCalls: true,
  promptTokens: true,
  completionTokens: true,
  costUsd: true,
  maxCostUsd: true,
  model: true,
  lastError: true,
  startedByName: true,
  heartbeatAt: true,
  startedAt: true,
  finishedAt: true,
} satisfies Prisma.QualityAgentRunSelect

const runView = (
  run: Prisma.QualityAgentRunGetPayload<{ select: typeof RUN_SELECT }>,
  user: AuthenticatedUser
) => ({
  id: run.id,
  status: run.status,
  /** A run whose process died (deploy, crash): it can be resumed. */
  interrupted: run.status === "RUNNING" && !isRunAlive(run),
  total: run.eventIds.length,
  processed: run.processedIds.length,
  proposalCount: run.proposalCount,
  notFoundCount: run.notFoundCount,
  failureCount: run.failureCount,
  aiCalls: run.aiCalls,
  promptTokens: run.promptTokens,
  completionTokens: run.completionTokens,
  costUsd: run.costUsd,
  maxCostUsd: run.maxCostUsd,
  model: modelFor(user, run.model),
  lastError: run.lastError,
  startedByName: run.startedByName,
  startedAt: run.startedAt,
  finishedAt: run.finishedAt,
})

export type AgentRunView = ReturnType<typeof runView>

/** The latest batch run, for the progress bar (polled while it runs). */
export const getLatestAgentRun = async (): Promise<AgentRunView | null> => {
  const user = await requireRole("EDITOR")
  const run = await prisma.qualityAgentRun.findFirst({
    where: { batch: true },
    orderBy: { startedAt: "desc" },
    select: RUN_SELECT,
  })
  return run ? runView(run, user) : null
}

export const cancelAgentRun = async (runId: string): Promise<AgentActionResult> => {
  try {
    requireNational(await requireRole("EDITOR"))
    const { count } = await prisma.qualityAgentRun.updateMany({
      where: { id: runId, status: "RUNNING" },
      data: { status: "CANCELLED", finishedAt: new Date() },
    })
    revalidateAdmin()
    return count
      ? {
          success: true,
          message: "Recherche arrêtée. Les propositions déjà trouvées sont gardées.",
        }
      : { success: false, message: "Cette recherche n'est plus en cours." }
  } catch (error) {
    return failure(error)
  }
}

/** Continues a stopped, capped or interrupted run with the events it has not seen. */
export const resumeAgentRun = async (runId: string): Promise<AgentActionResult> => {
  try {
    requireNational(await requireRole("EDITOR"))
    const run = await prisma.qualityAgentRun.findUnique({ where: { id: runId } })
    if (!run || !run.batch) return { success: false, message: "Recherche introuvable." }
    if (isRunAlive(run)) return { success: false, message: "Cette recherche est déjà en cours." }
    if (run.processedIds.length >= run.eventIds.length) {
      return { success: false, message: "Cette recherche est terminée." }
    }
    // A capped run gets the same ceiling again, on top of what it spent.
    const revived = await reviveRun(
      runId,
      run.costUsd >= run.maxCostUsd ? run.costUsd + run.maxCostUsd : undefined
    )
    after(() => processRun(runId, revived.workerToken ?? ""))
    revalidateAdmin()
    return { success: true, message: "Recherche reprise.", runId }
  } catch (error) {
    return failure(error)
  }
}

export type ProposalFilters = {
  status: "PROPOSED" | "NOT_FOUND"
  field?: string
  department?: Department
  page: number
}

export const countOpenProposals = async () => {
  const user = await requireRole("EDITOR")
  return prisma.qualityProposal.count({
    where: { status: "PROPOSED", ...relatedEventScopeWhere(user) },
  })
}

export const getProposalsOverview = async (filters: ProposalFilters) => {
  const user = await requireRole("EDITOR")
  const status: QualityProposalStatus = filters.status
  const event = scopedDepartmentFilter(user, filters.department)
  // The per-field counts ignore the field filter, so each option shows its own total.
  const scope: Prisma.QualityProposalWhereInput = {
    status,
    ...(Object.keys(event).length ? { event } : {}),
  }
  const where: Prisma.QualityProposalWhereInput = {
    ...scope,
    ...(filters.field ? { field: filters.field } : {}),
  }
  const [total, byField, proposals] = await Promise.all([
    prisma.qualityProposal.count({ where }),
    prisma.qualityProposal.groupBy({ by: ["field"], where: scope, _count: { _all: true } }),
    prisma.qualityProposal.findMany({
      where,
      select: {
        ...PROPOSAL_SELECT,
        event: {
          select: { id: true, titleFr: true, city: true, department: true, published: true },
        },
      },
      orderBy: [{ confidence: "desc" }, { createdAt: "asc" }, { id: "asc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ])
  const fieldTotals = Object.fromEntries(
    byField.map((row) => [row.field, row._count._all])
  ) as Record<string, number>
  return {
    total,
    fieldTotals,
    proposals: withEvent(proposals),
    page: filters.page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  }
}

export type ProposalsOverview = Awaited<ReturnType<typeof getProposalsOverview>>

/** Applies the selected proposals: the editor's validation, the only way a value is written. */
export const acceptProposalsAction = async (ids: string[]): Promise<AgentActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!validIds(ids)) return { success: false, message: "Aucune proposition sélectionnée." }
    await requireProposalsInScope(user, ids)
    const { accepted, stale, events } = await acceptProposals(ids, user)
    const slugs = events.filter((event) => event.published).map((event) => event.slug)
    if (slugs.length) {
      expirePublicData("events")
      revalidatePublic("/evenements", ...slugs.map((slug) => `/evenement/${slug}`), "/")
    }
    revalidateAdmin(events.map((event) => event.id))
    if (!accepted && !stale) {
      return { success: false, message: "Ces propositions ont déjà été traitées." }
    }
    return {
      success: accepted > 0,
      message:
        (accepted ? `${plural(accepted, "proposition validée", "propositions validées")}.` : "") +
        (stale
          ? ` ${plural(stale, "proposition périmée", "propositions périmées")} : le champ a changé depuis, relancez la recherche.`
          : ""),
    }
  } catch (error) {
    return failure(error)
  }
}

/**
 * The bulk button of "À traiter": validates the listed proposals, but only those still
 * open with a high confidence — the server re-checks, whatever the client sends.
 */
export const acceptConfidentProposalsAction = async (ids: string[]): Promise<AgentActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!validIds(ids)) return { success: false, message: "Aucune proposition sélectionnée." }
    await requireProposalsInScope(user, ids)
    const confident = await prisma.qualityProposal.findMany({
      where: { id: { in: ids }, status: "PROPOSED", confidence: { gte: HIGH_CONFIDENCE } },
      select: { id: true },
    })
    if (!confident.length) {
      return { success: false, message: "Aucune proposition à confiance élevée à valider." }
    }
    return await acceptProposalsAction(confident.map((proposal) => proposal.id))
  } catch (error) {
    return failure(error)
  }
}

export const rejectProposalsAction = async (ids: string[]): Promise<AgentActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!validIds(ids)) return { success: false, message: "Aucune proposition sélectionnée." }
    await requireProposalsInScope(user, ids)
    const { rejected, eventIds } = await rejectProposals(ids, user)
    revalidateAdmin(eventIds)
    return rejected
      ? {
          success: true,
          message: `${plural(rejected, "proposition écartée", "propositions écartées")}.`,
        }
      : { success: false, message: "Ces propositions ont déjà été traitées." }
  } catch (error) {
    return failure(error)
  }
}
