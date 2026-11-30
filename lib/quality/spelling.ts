import { descriptionToPlainText } from "@/lib/events/description"

// Client-safe: the admin form reads the stored check to apply it.

export type SpellingTexts = { titleFr: string; descriptionFr: string }

/** Stored on the event (`spellingCheck`): the texts the AI read and its corrected copy. */
export type SpellingCheck = {
  checked: SpellingTexts
  corrected: SpellingTexts
  checkedAt: string
}

export type SpellingChange = { from: string; to: string }

const isTexts = (value: unknown): value is SpellingTexts =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as SpellingTexts).titleFr === "string" &&
  typeof (value as SpellingTexts).descriptionFr === "string"

export const parseSpellingCheck = (value: unknown): SpellingCheck | null => {
  if (typeof value !== "object" || value === null) return null
  const { checked, corrected, checkedAt } = value as Partial<SpellingCheck>
  return isTexts(checked) && isTexts(corrected) && typeof checkedAt === "string"
    ? { checked, corrected, checkedAt }
    : null
}

export const sameTexts = (a: SpellingTexts, b: SpellingTexts) =>
  a.titleFr === b.titleFr && a.descriptionFr === b.descriptionFr

/**
 * The corrected texts, only while the event still has the texts the AI read
 * and the AI changed something: any later edit makes the correction stale.
 */
export const pendingSpelling = (event: SpellingTexts & { spellingCheck: unknown }) => {
  const check = parseSpellingCheck(event.spellingCheck)
  if (!check || !sameTexts(check.checked, event) || sameTexts(check.corrected, event)) return null
  return check.corrected
}

const words = (text: string) => text.split(/\s+/).filter(Boolean)

// Beyond this many words a description is not worth a word-by-word comparison.
const MAX_DIFF_WORDS = 2000

/** Word-level differences, as replaced runs of words (longest common subsequence). */
export const diffWords = (before: string, after: string): SpellingChange[] => {
  const a = words(before)
  const b = words(after)
  if (a.length > MAX_DIFF_WORDS || b.length > MAX_DIFF_WORDS) {
    return before === after ? [] : [{ from: before, to: after }]
  }
  const width = b.length + 1
  const lengths = new Uint16Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i * width + j] =
        a[i] === b[j]
          ? lengths[(i + 1) * width + j + 1] + 1
          : Math.max(lengths[(i + 1) * width + j], lengths[i * width + j + 1])
    }
  }
  const changes: SpellingChange[] = []
  let from: string[] = []
  let to: string[] = []
  const flush = () => {
    if (from.length || to.length) changes.push({ from: from.join(" "), to: to.join(" ") })
    from = []
    to = []
  }
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      flush()
      i++
      j++
    } else if (
      j >= b.length ||
      (i < a.length && lengths[(i + 1) * width + j] >= lengths[i * width + j + 1])
    ) {
      from.push(a[i++])
    } else {
      to.push(b[j++])
    }
  }
  flush()
  return changes
}

/** What the editor reads: the changed words of the title, then of the description. */
export const spellingChanges = (current: SpellingTexts, corrected: SpellingTexts) => [
  ...diffWords(current.titleFr, corrected.titleFr),
  ...diffWords(
    descriptionToPlainText(current.descriptionFr),
    descriptionToPlainText(corrected.descriptionFr)
  ),
]

const SHOWN_CHANGES = 6

export const formatSpellingChanges = (changes: SpellingChange[]) => {
  const shown = changes
    .slice(0, SHOWN_CHANGES)
    .map(({ from, to }) =>
      !from ? `ajout de « ${to} »` : !to ? `suppression de « ${from} »` : `« ${from} » → « ${to} »`
    )
  const more = changes.length - shown.length
  return [...shown, ...(more > 0 ? [`+ ${more} autre${more > 1 ? "s" : ""}`] : [])].join(" ; ")
}
