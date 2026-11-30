import { descriptionToPlainText } from "@/lib/events/description"
import { formatLongDay } from "@/lib/quality/end-date"
import { CATEGORY_OPTIONS } from "@/lib/schemas/event"
import {
  isTrackedField,
  parseChildrenPrice,
  parsePhotos,
  TRACKED_FIELD_LABELS,
} from "@/lib/tourinsoft/tracked-fields"

const PRICING_LABELS: Record<string, string> = {
  FREE: "Gratuit",
  PAID: "Payant",
  UNKNOWN: "Non renseigné",
}

export const EMPTY_VALUE = "(vide)"

const euros = (amount: number) => amount.toLocaleString("fr-FR", { maximumFractionDigits: 2 })

// The file name reads better than a long CDN address; the full URL stays in the link.
export const photoName = (url: string) => {
  try {
    return decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? url)
  } catch {
    return url
  }
}

export const changeFieldLabel = (field: string) =>
  isTrackedField(field) ? TRACKED_FIELD_LABELS[field] : field

/** A stored change value as an editor reads it. */
export const formatChangeValue = (field: string, value: string | null): string => {
  if (!value) return EMPTY_VALUE
  if (field === "dateStart" || field === "dateEnd") {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatLongDay(value) : value
  }
  if (field === "pricingType" || field === "childrenPricingType") {
    return PRICING_LABELS[value] ?? value
  }
  if (field === "descriptionFr") return descriptionToPlainText(value)
  if (field === "category") {
    return CATEGORY_OPTIONS.find((option) => option.value === value)?.label ?? value
  }
  if (field === "childrenPrice") {
    const { childrenPriceMin: min, childrenPriceMax: max } = parseChildrenPrice(value)
    if (min === null) return value
    return max === null || max === min ? `${euros(min)} €` : `de ${euros(min)} à ${euros(max)} €`
  }
  if (field === "photos") {
    const photos = parsePhotos(value)
    if (!photos.length) return EMPTY_VALUE
    return photos
      .map((photo, index) => {
        const caption = [photo.title, photo.credit && `© ${photo.credit}`]
          .filter(Boolean)
          .join(", ")
        return `${index + 1}. ${photoName(photo.url)}${caption ? ` (${caption})` : ""}`
      })
      .join("\n")
  }
  return value
}

export type DiffPart = { kind: "same" | "removed" | "added"; text: string }

// Above this many word pairs the LCS table gets too large for a browser.
const MAX_DIFF_CELLS = 4_000_000

const tokenize = (text: string) => text.match(/\s+|[^\s]+/g) ?? []

type Op = { kind: DiffPart["kind"]; text: string }

const isSpace = (text: string) => /^\s+$/.test(text)

/**
 * Groups the token operations into readable parts: a space between two changes
 * belongs to both, so "du château" → "de l'abbaye" reads as one replacement.
 */
const groupOps = (ops: Op[]): DiffPart[] => {
  const parts: DiffPart[] = []
  let removed = ""
  let added = ""
  const flush = () => {
    if (removed) parts.push({ kind: "removed", text: removed })
    if (added) parts.push({ kind: "added", text: added })
    removed = ""
    added = ""
  }
  ops.forEach((op, index) => {
    if (op.kind === "removed") removed += op.text
    else if (op.kind === "added") added += op.text
    else if (
      isSpace(op.text) &&
      (removed || added) &&
      ops[index + 1] &&
      ops[index + 1].kind !== "same"
    ) {
      removed += removed ? op.text : ""
      added += added ? op.text : ""
    } else {
      flush()
      const last = parts.at(-1)
      if (last?.kind === "same") last.text += op.text
      else parts.push({ kind: "same", text: op.text })
    }
  })
  flush()
  return parts
}

/**
 * Word-level diff from `before` to `after` (longest common subsequence). Returns
 * null when the texts are too long to compare; show them side by side instead.
 */
export const diffWords = (before: string, after: string): DiffPart[] | null => {
  const a = tokenize(before)
  const b = tokenize(after)
  if (a.length * b.length > MAX_DIFF_CELLS) return null
  const width = b.length + 1
  const lengths = new Uint32Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i * width + j] =
        a[i] === b[j]
          ? lengths[(i + 1) * width + j + 1] + 1
          : Math.max(lengths[(i + 1) * width + j], lengths[i * width + j + 1])
    }
  }
  const ops: Op[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      ops.push({ kind: "same", text: a[i] })
      i++
      j++
    } else if (lengths[(i + 1) * width + j] >= lengths[i * width + j + 1]) {
      ops.push({ kind: "removed", text: a[i++] })
    } else {
      ops.push({ kind: "added", text: b[j++] })
    }
  }
  while (i < a.length) ops.push({ kind: "removed", text: a[i++] })
  while (j < b.length) ops.push({ kind: "added", text: b[j++] })
  return groupOps(ops)
}
