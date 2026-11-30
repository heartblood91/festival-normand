import { getAiStatus } from "@/lib/ai/client"
import { proofreadEditorTexts } from "@/lib/ai/spelling"
import { prisma } from "@/lib/prisma"
import { refreshEventQualitySafely } from "@/lib/quality/store"
import {
  parseSpellingCheck,
  sameTexts,
  type SpellingCheck,
  type SpellingTexts,
} from "@/lib/quality/spelling"

export type SpellingReviewOutcome =
  | "ai-disabled"
  | "missing"
  | "import-pending"
  | "unchanged"
  | "accepted"
  | "checked"
  | "stale"

const spellingCheck = (checked: SpellingTexts, corrected: SpellingTexts): SpellingCheck => ({
  checked,
  corrected,
  checkedAt: new Date().toISOString(),
})

// The write only lands while the event still has the texts that were read.
const storeCheck = async (eventId: string, checked: SpellingTexts, corrected: SpellingTexts) => {
  const { count } = await prisma.event.updateMany({
    where: { id: eventId, titleFr: checked.titleFr, descriptionFr: checked.descriptionFr },
    data: { spellingCheck: spellingCheck(checked, corrected) },
  })
  if (count) await refreshEventQualitySafely(eventId)
  return count > 0
}

/**
 * Proofreads the French title and description an editor saved, and stores
 * the correction for the TEXT_SPELLING issue. The texts themselves are never
 * changed here: the editor applies the correction, or not.
 */
export const reviewEventSpelling = async (
  eventId: string,
  { userId }: { userId?: string } = {}
): Promise<SpellingReviewOutcome> => {
  if (!getAiStatus().enabled) return "ai-disabled"
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      titleFr: true,
      descriptionFr: true,
      tourinsoftId: true,
      textsCorrectedAt: true,
      spellingCheck: true,
    },
  })
  if (!event) return "missing"
  // Imported texts get their automatic correction first (lib/tourinsoft/text-correction.ts).
  if (event.tourinsoftId && !event.textsCorrectedAt) return "import-pending"
  const texts = { titleFr: event.titleFr, descriptionFr: event.descriptionFr }
  const stored = parseSpellingCheck(event.spellingCheck)
  if (stored && sameTexts(stored.checked, texts)) return "unchanged"
  // The editor saved the proposed correction: nothing left to read.
  if (stored && sameTexts(stored.corrected, texts)) {
    return (await storeCheck(eventId, texts, texts)) ? "accepted" : "stale"
  }
  const corrected = await proofreadEditorTexts(texts, { eventId, userId })
  return (await storeCheck(eventId, texts, corrected)) ? "checked" : "stale"
}

/** Marks the stored correction as applied: the event now has the corrected texts. */
export const appliedSpellingCheck = (corrected: SpellingTexts) =>
  spellingCheck(corrected, corrected)
