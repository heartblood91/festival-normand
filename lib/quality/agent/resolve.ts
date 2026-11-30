import { createHash } from "node:crypto"
import type { Prisma, QualityProposalStatus } from "@prisma/client"
import { toLocalDateInput } from "@/lib/admin/form-status"
import { AiError, describeAiError, isAiConfigured, type ChatUsage } from "@/lib/ai/client"
import { departmentByEnum } from "@/lib/festival/departments"
import { prisma } from "@/lib/prisma"
import { proposeCoverAlt, proposeFromSources } from "@/lib/quality/agent/ai"
import { listProposals, type DraftProposal } from "@/lib/quality/agent/deterministic"
import { loadSources, type AgentEvent } from "@/lib/quality/agent/sources"
import {
  AGENT_CODES,
  AGENT_TARGETS,
  COMMUNES_SOURCE,
  IMAGE_SOURCE,
  type ProposalField,
} from "@/lib/quality/agent/targets"
import type { ValidationContext } from "@/lib/quality/agent/validate"
import { QUALITY_EVENT_SELECT } from "@/lib/quality/store"
import { getEditionSettings } from "@/lib/queries/edition"

// Not "use server": the guarded actions and the background runner call this.

export const AGENT_EVENT_SELECT = {
  ...QUALITY_EVENT_SELECT,
  organizer: true,
} satisfies Prisma.EventSelect

/** The stored value of a proposal's field, as the panels and the stale check compare it. */
export const currentFieldValue = (event: AgentEvent, field: ProposalField): string => {
  if (field === "dateEnd") return event.dateEnd ? toLocalDateInput(event.dateEnd) : ""
  const value = event[field]
  return typeof value === "string" ? value.trim() : ""
}

/** A proposal holds while its field keeps the value it was made for. */
export const fieldHash = (event: AgentEvent, field: ProposalField) =>
  createHash("sha256")
    .update(`${field}=${currentFieldValue(event, field)}`)
    .digest("hex")

// An editor's "no" stands; "introuvable" stands for batches, a manual search retries it.
const SETTLED: QualityProposalStatus[] = ["PROPOSED", "REJECTED", "NOT_FOUND"]

type OpenIssue = { key: string; code: string; suggestion: string | null }

type Need = { issue: OpenIssue; field: ProposalField }

type Outcome = {
  issue: OpenIssue
  field: ProposalField
  draft: (DraftProposal & { model?: string }) | null
  /** For "introuvable": where the assistant looked and why it stopped. */
  searched?: { source: string; rationale: string }
}

export type ResolveResult = {
  proposals: number
  notFound: number
  usage: ChatUsage[]
  /** Fields left for the AI while no AI provider is available. */
  aiSkipped: number
  errors: string[]
}

const EMPTY_RESULT: ResolveResult = {
  proposals: 0,
  notFound: 0,
  usage: [],
  aiSkipped: 0,
  errors: [],
}

/**
 * Marks as stale the open proposals of an event whose field changed since, or
 * whose issue is gone (fixed, dismissed): they would apply to something else.
 */
export const expireOutdatedProposals = async (eventId: string) => {
  const [event, issues, proposals] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId }, select: AGENT_EVENT_SELECT }),
    prisma.qualityIssue.findMany({
      where: { eventId, dismissedAt: null },
      select: { key: true },
    }),
    prisma.qualityProposal.findMany({
      where: { eventId, status: { in: ["PROPOSED", "NOT_FOUND"] } },
      select: { id: true, issueKey: true, field: true, baseHash: true },
    }),
  ])
  if (!event) return
  const openKeys = new Set(issues.map((issue) => issue.key))
  const stale = proposals.filter(
    (proposal) =>
      !openKeys.has(proposal.issueKey) ||
      proposal.baseHash !== fieldHash(event, proposal.field as ProposalField)
  )
  if (!stale.length) return
  await prisma.qualityProposal.updateMany({
    where: { id: { in: stale.map((proposal) => proposal.id) } },
    data: { status: "STALE" },
  })
}

const validationContext = (event: AgentEvent): ValidationContext => ({
  startDay: toLocalDateInput(event.dateStart),
  titleFr: event.titleFr,
  departmentCode: departmentByEnum(event.department)?.code,
})

/** What still needs a search: one entry per issue and field, minus settled ones. */
const pendingNeeds = async (
  event: AgentEvent,
  issues: OpenIssue[],
  retryNotFound: boolean
): Promise<Need[]> => {
  const settled = await prisma.qualityProposal.findMany({
    where: {
      eventId: event.id,
      status: { in: retryNotFound ? ["PROPOSED", "REJECTED"] : SETTLED },
    },
    select: { issueKey: true, field: true, baseHash: true },
  })
  const done = new Set(settled.map((p) => `${p.issueKey}|${p.field}|${p.baseHash}`))
  return issues.flatMap((issue) => {
    const target = AGENT_TARGETS[issue.code]
    if (!target || (target.unlessSuggested && issue.suggestion)) return []
    return target.fields
      .filter((field) => !done.has(`${issue.key}|${field}|${fieldHash(event, field)}`))
      .map((field) => ({ issue, field }))
  })
}

const store = async (event: AgentEvent, outcomes: Outcome[], runId?: string) => {
  for (const { issue, field, draft, searched } of outcomes) {
    const baseHash = fieldHash(event, field)
    await prisma.$transaction([
      // The newest answer replaces the open ones for the same field.
      prisma.qualityProposal.updateMany({
        where: { eventId: event.id, field, status: { in: ["PROPOSED", "NOT_FOUND"] } },
        data: { status: "STALE" },
      }),
      prisma.qualityProposal.create({
        data: draft
          ? {
              eventId: event.id,
              issueKey: issue.key,
              issueCode: issue.code,
              field,
              value: draft.value,
              valueEn: draft.valueEn ?? null,
              source: draft.source,
              sourceQuote: draft.sourceQuote ?? null,
              confidence: draft.confidence,
              rationale: draft.rationale || null,
              model: draft.model ?? null,
              baseHash,
              runId: runId ?? null,
            }
          : {
              eventId: event.id,
              issueKey: issue.key,
              issueCode: issue.code,
              field,
              value: null,
              source: searched?.source ?? "",
              confidence: 0,
              rationale: searched?.rationale ?? null,
              baseHash,
              status: "NOT_FOUND",
              runId: runId ?? null,
            },
      }),
    ])
  }
}

const LIST_NOT_FOUND = {
  source: COMMUNES_SOURCE,
  rationale: "La liste des communes ne permet pas de déduire cette valeur.",
}

const errorText = (error: unknown) =>
  error instanceof AiError
    ? describeAiError(error)
    : error instanceof Error
      ? error.message.slice(0, 200)
      : "erreur inconnue"

/**
 * Looks for a value for each open issue the assistant handles: the communes list
 * first, then the AI reading the sheet and the organiser's website (or the cover
 * image for alt text). Every answer is stored as a proposal, "introuvable"
 * included; nothing is written to the event.
 */
export const resolveEventProposals = async (
  eventId: string,
  { runId, retryNotFound = false }: { runId?: string; retryNotFound?: boolean } = {}
): Promise<ResolveResult> => {
  await expireOutdatedProposals(eventId)
  const [event, issues] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId }, select: AGENT_EVENT_SELECT }),
    prisma.qualityIssue.findMany({
      where: { eventId, dismissedAt: null, code: { in: AGENT_CODES } },
      select: { key: true, code: true, suggestion: true },
    }),
  ])
  if (!event || !issues.length) return EMPTY_RESULT
  const needs = await pendingNeeds(event, issues, retryNotFound)
  if (!needs.length) return EMPTY_RESULT

  const outcomes: Outcome[] = []
  const left: Need[] = []
  for (const need of needs) {
    const target = AGENT_TARGETS[need.issue.code]
    const draft = target.communes
      ? listProposals(need.issue.code, event).find((candidate) => candidate.field === need.field)
      : undefined
    if (draft) outcomes.push({ ...need, draft })
    else if (target.ai) left.push(need)
    else outcomes.push({ ...need, draft: null, searched: LIST_NOT_FOUND })
  }

  const result: ResolveResult = { ...EMPTY_RESULT, usage: [], errors: [] }
  const textNeeds = left.filter((need) => AGENT_TARGETS[need.issue.code].ai === "text")
  const visionNeeds = left.filter((need) => AGENT_TARGETS[need.issue.code].ai === "vision")
  if (!isAiConfigured()) {
    result.aiSkipped = left.length
  } else {
    if (textNeeds.length) {
      const fields = [...new Set(textNeeds.map((need) => need.field))]
      const { sources, websiteError } = await loadSources(event, true)
      const { year } = await getEditionSettings()
      try {
        const answer = await proposeFromSources(
          fields,
          sources,
          { ...validationContext(event), editionYear: year },
          { eventId, runId }
        )
        result.usage.push(...answer.usage)
        const model = answer.usage[0]?.model
        const searched = {
          source: sources.map((source) => source.label).join(" · "),
          rationale:
            "Aucune source ne donne cette valeur." +
            (websiteError ? ` Site de l'organisateur illisible (${websiteError}).` : "") +
            (event.website ? "" : " La fiche n'a pas de site web."),
        }
        for (const need of textNeeds) {
          const draft = answer.drafts.find((candidate) => candidate.field === need.field)
          outcomes.push({ ...need, draft: draft ? { ...draft, model } : null, searched })
        }
      } catch (error) {
        result.errors.push(`Recherche IA : ${errorText(error)}`)
      }
    }
    for (const need of visionNeeds) {
      if (!event.coverImage) continue
      try {
        const answer = await proposeCoverAlt(event.coverImage, `${event.titleFr} — ${event.city}`, {
          eventId,
          runId,
        })
        result.usage.push(...answer.usage)
        outcomes.push({
          ...need,
          draft: answer.draft ? { ...answer.draft, model: answer.usage[0]?.model } : null,
          searched: {
            source: IMAGE_SOURCE,
            rationale: answer.error
              ? `Analyse impossible : ${answer.error}.`
              : "L'image ne permet pas une description fiable.",
          },
        })
      } catch (error) {
        result.errors.push(`Analyse de l'image : ${errorText(error)}`)
      }
    }
  }

  await store(event, outcomes, runId)
  result.proposals = outcomes.filter((outcome) => outcome.draft).length
  result.notFound = outcomes.length - result.proposals
  return result
}
