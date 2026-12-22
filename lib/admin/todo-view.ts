// Plain view of the "À traiter" queues for the client board: labels resolved on the
// server, so the board ships no Prisma types and no field tables.
import { departmentByEnum } from "@/lib/festival/departments"
import {
  confidenceLabel,
  HIGH_CONFIDENCE,
  isProposalField,
  PROPOSAL_FIELD_LABELS,
} from "@/lib/quality/agent/targets"
import { changeFieldLabel, EMPTY_VALUE, formatChangeValue } from "@/lib/tourinsoft/change-display"
import { parsePhotos } from "@/lib/tourinsoft/tracked-fields"
import type { SyncLine, TodoCounts, TodoItems } from "./todo"

type EventRef = { id: string; titleFr: string; city: string; department: string }

export type TodoEvent = { id: string; title: string; place: string }

export type TodoView = {
  counts: Omit<TodoCounts, "total" | "textCorrections">
  errors: { id: string; event: TodoEvent; message: string }[] | null
  reviews:
    | {
        id: string
        event: TodoEvent
        author: string
        rating: number
        excerpt: string
        verdict: "approve" | "reject" | "doubt" | null
        reason: string | null
      }[]
    | null
  changes:
    | { id: string; event: TodoEvent; field: string; current: string; upstream: string }[]
    | null
  proposals:
    | {
        id: string
        event: TodoEvent
        field: string
        value: string
        source: string | null
        confidence: string
        high: boolean
      }[]
    | null
  confidentProposalIds: string[]
  fundraising:
    | {
        id: string
        event: TodoEvent
        title: string
        url: string | null
        city: string | null
        distanceKm: number | null
        collectedPercent: number | null
      }[]
    | null
  drafts: { id: string; event: TodoEvent; origin: string; createdAt: string }[] | null
  warnings: { code: string; label: string; count: number }[] | null
}

const EXCERPT_LENGTH = 180

export const todoEvent = (event: EventRef): TodoEvent => {
  const department = departmentByEnum(event.department)
  const city = event.city.trim()
  return {
    id: event.id,
    title: event.titleFr,
    // Imported events may have no city: the department alone still says where.
    place: !department ? city : city ? `${city} (${department.code})` : department.nameFr,
  }
}

export const excerpt = (text: string, length = EXCERPT_LENGTH) => {
  const flat = text.replace(/\s+/g, " ").trim()
  return flat.length <= length ? flat : `${flat.slice(0, length - 1).trimEnd()}…`
}

const VERDICTS = new Set(["approve", "reject", "doubt"])

/** Where a draft comes from: the old site keeps a `directus-` id when it had no Tourinsoft id. */
export const draftOrigin = (tourinsoftId: string | null) =>
  !tourinsoftId ? "saisie" : tourinsoftId.startsWith("directus-") ? "ancien site" : "Tourinsoft"

export const toTodoView = (counts: TodoCounts, items: TodoItems): TodoView => ({
  counts: {
    errors: counts.errors,
    reviews: counts.reviews,
    changes: counts.changes,
    proposals: counts.proposals,
    fundraising: counts.fundraising,
    drafts: counts.drafts,
  },
  errors:
    items.errors?.map((issue) => ({
      id: issue.id,
      event: todoEvent(issue.event),
      message: issue.messageFr,
    })) ?? null,
  reviews:
    items.reviews?.map((review) => ({
      id: review.id,
      event: todoEvent(review.event),
      author: review.authorName,
      rating: review.rating,
      excerpt: excerpt(review.comment ?? ""),
      verdict: VERDICTS.has(review.aiVerdict ?? "")
        ? (review.aiVerdict as "approve" | "reject" | "doubt")
        : null,
      reason: review.aiReason,
    })) ?? null,
  changes:
    items.changes?.map((change) => ({
      id: change.id,
      event: todoEvent(change.event),
      field: changeFieldLabel(change.field),
      current: changeSummary(change.field, change.editorValue, change.upstreamValue),
      upstream: changeSummary(change.field, change.upstreamValue, change.editorValue),
    })) ?? null,
  proposals:
    items.proposals?.map((proposal) => ({
      id: proposal.id,
      event: todoEvent(proposal.event),
      field: isProposalField(proposal.field)
        ? PROPOSAL_FIELD_LABELS[proposal.field]
        : proposal.field,
      value: excerpt(proposal.value ?? "", 120),
      source: proposal.source,
      confidence: confidenceLabel(proposal.confidence),
      high: proposal.confidence >= HIGH_CONFIDENCE,
    })) ?? null,
  confidentProposalIds: items.confidentProposalIds,
  fundraising:
    items.fundraising?.map((suggestion) => ({
      id: suggestion.id,
      event: todoEvent(suggestion.event),
      title: suggestion.title,
      url: suggestion.url,
      city: suggestion.city,
      distanceKm: suggestion.distanceKm,
      collectedPercent: suggestion.collectedPercent,
    })) ?? null,
  drafts:
    items.drafts?.map((draft) => ({
      id: draft.id,
      event: todoEvent(draft),
      origin: draftOrigin(draft.tourinsoftId),
      createdAt: draft.createdAt.toISOString(),
    })) ?? null,
  warnings:
    items.warnings?.map((row) => ({ code: row.code, label: row.labelFr, count: row.count })) ??
    null,
})

const relative = new Intl.RelativeTimeFormat("fr", { numeric: "auto" })

/** "il y a 2 heures", "hier"… for the sync line. */
export const sinceLabel = (date: Date, now = new Date()) => {
  const minutes = Math.round((date.getTime() - now.getTime()) / 60_000)
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute")
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 48) return relative.format(hours, "hour")
  return relative.format(Math.round(hours / 24), "day")
}

/** A change value in a few words; photo lists are counted rather than listed by file name. */
const changeSummary = (field: string, value: string | null, other: string | null) => {
  if (field !== "photos") return excerpt(formatChangeValue(field, value), 120)
  const photos = parsePhotos(value ?? "")
  if (!photos.length) return EMPTY_VALUE
  const known = new Set(parsePhotos(other ?? "").map((photo) => photo.url))
  const added = photos.filter((photo) => !known.has(photo.url)).length
  const total = `${photos.length} photo${photos.length > 1 ? "s" : ""}`
  return added > 0 && known.size > 0
    ? `${total}, dont ${added} différente${added > 1 ? "s" : ""}`
    : total
}

export type SyncView = { tone: "ok" | "alert"; text: string }

export const syncView = (line: SyncLine, now = new Date()): SyncView => {
  if (!line.run) return { tone: "alert", text: "Synchronisation Tourinsoft : jamais lancée." }
  const { run } = line
  const since = sinceLabel(new Date(run.startedAt), now)
  if (run.status === "RUNNING")
    return { tone: "ok", text: `Synchronisation Tourinsoft en cours (${since}).` }
  if (line.status === "alert") {
    const what = run.status === "FAILED" ? "en échec" : "partielle"
    const failed =
      run.failed > 0 ? ` : ${run.failed} fiche${run.failed > 1 ? "s" : ""} en erreur` : ""
    return {
      tone: "alert",
      text: `Synchronisation Tourinsoft ${what} ${since}${failed}.`,
    }
  }
  if (line.status === "late") {
    return { tone: "alert", text: `Synchronisation Tourinsoft en retard : dernière ${since}.` }
  }
  const updated = run.created + run.updated
  return {
    tone: "ok",
    text: `Synchronisation Tourinsoft réussie ${since} · ${updated} fiche${updated > 1 ? "s" : ""} mise${updated > 1 ? "s" : ""} à jour.`,
  }
}
