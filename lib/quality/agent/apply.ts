import type { Prisma } from "@prisma/client"
import { isAiConfigured, translateText } from "@/lib/ai/client"
import { descriptionToEditorHtml } from "@/lib/events/description"
import { prisma } from "@/lib/prisma"
import { AGENT_EVENT_SELECT, expireOutdatedProposals, fieldHash } from "@/lib/quality/agent/resolve"
import { isProposalField, type ProposalField } from "@/lib/quality/agent/targets"
import { refreshEventQuality } from "@/lib/quality/store"
import { markEditorEdited, markHumanAction } from "@/lib/tourinsoft/changes"

// Not "use server": lib/actions/quality-agent.ts checks the role, then calls these.

type Editor = { id: string; name: string }

const translated = async (text: string): Promise<string | null> => {
  if (!isAiConfigured()) return null
  try {
    return await translateText(text, "fr", "en")
  } catch (error) {
    console.error("Quality proposal translation failed:", error)
    return null
  }
}

/** Event columns for an accepted value; French texts get a fresh English copy. */
export const proposalData = async (
  field: ProposalField,
  value: string,
  valueEn: string | null
): Promise<Prisma.EventUncheckedUpdateInput> => {
  switch (field) {
    case "pricingType":
      return { pricingType: value === "FREE" ? "FREE" : "PAID", pricingTypeSetByEditor: true }
    case "dateEnd":
      return { dateEnd: new Date(value) }
    case "titleFr": {
      const titleEn = await translated(value)
      return { titleFr: value, ...(titleEn ? { titleEn } : {}) }
    }
    case "descriptionFr": {
      const html = descriptionToEditorHtml(value)
      const descriptionEn = await translated(html)
      return { descriptionFr: html, ...(descriptionEn ? { descriptionEn } : {}) }
    }
    case "coverImageAltFr":
      return { coverImageAltFr: value, ...(valueEn ? { coverImageAltEn: valueEn } : {}) }
    default:
      return { [field]: value }
  }
}

export type ApplyResult = {
  accepted: number
  stale: number
  /** Events changed, for the public cache. */
  events: { id: string; slug: string; published: boolean }[]
}

/**
 * Writes the validated proposals. A proposal whose field changed since it was
 * made is marked stale and skipped. Accepted fields become the editor's against
 * Tourinsoft, then the quality rules run again on each event.
 */
export const acceptProposals = async (ids: string[], editor: Editor): Promise<ApplyResult> => {
  const proposals = await prisma.qualityProposal.findMany({
    where: { id: { in: ids }, status: "PROPOSED", value: { not: null } },
    orderBy: { createdAt: "asc" },
  })
  const byEvent = Map.groupBy(proposals, (proposal) => proposal.eventId)
  const result: ApplyResult = { accepted: 0, stale: 0, events: [] }
  for (const [eventId, group] of byEvent) {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { ...AGENT_EVENT_SELECT, slug: true, published: true },
    })
    if (!event) continue
    const fresh = new Map<ProposalField, (typeof group)[number]>()
    const staleIds: string[] = []
    for (const proposal of group) {
      const { field } = proposal
      if (!isProposalField(field) || fresh.has(field)) continue
      if (proposal.baseHash !== fieldHash(event, field)) staleIds.push(proposal.id)
      else fresh.set(field, proposal)
    }
    let data: Prisma.EventUncheckedUpdateInput = {}
    for (const [field, proposal] of fresh) {
      data = { ...data, ...(await proposalData(field, proposal.value ?? "", proposal.valueEn)) }
    }
    const decided = { decidedAt: new Date(), decidedById: editor.id, decidedByName: editor.name }
    await prisma.$transaction([
      ...(fresh.size ? [prisma.event.update({ where: { id: eventId }, data })] : []),
      prisma.qualityProposal.updateMany({
        where: { id: { in: [...fresh.values()].map((proposal) => proposal.id) } },
        data: { status: "ACCEPTED", ...decided },
      }),
      prisma.qualityProposal.updateMany({
        where: { id: { in: staleIds } },
        data: { status: "STALE" },
      }),
    ])
    result.stale += staleIds.length
    if (!fresh.size) continue
    // An editor's choice: the Tourinsoft sync must not undo it.
    await markEditorEdited(eventId, [...fresh.keys()])
    await refreshEventQuality(eventId)
    await expireOutdatedProposals(eventId)
    result.accepted += fresh.size
    result.events.push({ id: eventId, slug: event.slug, published: event.published })
  }
  return result
}

/** Records the editor's "no": the same value is not proposed again for this field value. */
export const rejectProposals = async (ids: string[], editor: Editor) => {
  const proposals = await prisma.qualityProposal.findMany({
    where: { id: { in: ids }, status: { in: ["PROPOSED", "NOT_FOUND"] } },
    select: { id: true, eventId: true },
  })
  await prisma.qualityProposal.updateMany({
    where: { id: { in: proposals.map((proposal) => proposal.id) } },
    data: {
      status: "REJECTED",
      decidedAt: new Date(),
      decidedById: editor.id,
      decidedByName: editor.name,
    },
  })
  const eventIds = [...new Set(proposals.map((p) => p.eventId))]
  await markHumanAction(eventIds)
  return { rejected: proposals.length, eventIds }
}
