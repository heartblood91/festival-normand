import { getAiStatus, translateText } from "@/lib/ai/client"
import { proofreadEditorTexts } from "@/lib/ai/spelling"
import { prisma } from "@/lib/prisma"
import { refreshEventQualitySafely } from "@/lib/quality/store"
import { expirePublicDataNow } from "@/lib/revalidate-public"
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

/** The news proofreading reads its content as the description. */
const newsTexts = (news: { titleFr: string; contentFr: string }): SpellingTexts => ({
  titleFr: news.titleFr,
  descriptionFr: news.contentFr,
})

/** As `reviewEventSpelling`, for a news article the editor saved. */
export const reviewNewsSpelling = async (
  newsId: string,
  { userId }: { userId?: string } = {}
): Promise<SpellingReviewOutcome> => {
  if (!getAiStatus().enabled) return "ai-disabled"
  const news = await prisma.news.findUnique({
    where: { id: newsId },
    select: { titleFr: true, contentFr: true, spellingCheck: true },
  })
  if (!news) return "missing"
  const texts = newsTexts(news)
  const stored = parseSpellingCheck(news.spellingCheck)
  if (stored && sameTexts(stored.checked, texts)) return "unchanged"
  const corrected =
    stored && sameTexts(stored.corrected, texts)
      ? texts
      : await proofreadEditorTexts(texts, { userId })
  const { count } = await prisma.news.updateMany({
    where: { id: newsId, titleFr: news.titleFr, contentFr: news.contentFr },
    data: { spellingCheck: spellingCheck(texts, corrected) },
  })
  if (!count) return "stale"
  return corrected === texts ? "accepted" : "checked"
}

/** Marks the stored correction as applied: the event now has the corrected texts. */
export const appliedSpellingCheck = (corrected: SpellingTexts) =>
  spellingCheck(corrected, corrected)

const EN_FIELD = { titleFr: "titleEn", descriptionFr: "descriptionEn" } as const

/**
 * After a spelling correction is applied, the English copy of each corrected
 * text is translated again. Written only while the French texts are still the
 * corrected ones; a failed translation keeps the previous English text.
 */
export const retranslateCorrectedTexts = async (
  eventId: string,
  before: SpellingTexts,
  corrected: SpellingTexts,
  { userId }: { userId?: string } = {}
) => {
  if (!getAiStatus().enabled) return false
  const fields = (["titleFr", "descriptionFr"] as const).filter(
    (field) => before[field] !== corrected[field] && corrected[field].trim()
  )
  const translations = await Promise.all(
    fields.map(async (field) => {
      try {
        const text = await translateText(corrected[field], "fr", "en", { eventId, userId })
        return text.trim() ? ([EN_FIELD[field], text.trim()] as const) : null
      } catch (error) {
        console.error(`Translation of corrected ${field} of event ${eventId} failed:`, error)
        return null
      }
    })
  )
  const data = Object.fromEntries(translations.filter((entry) => entry !== null))
  if (!Object.keys(data).length) return false
  const { count } = await prisma.event.updateMany({
    where: { id: eventId, titleFr: corrected.titleFr, descriptionFr: corrected.descriptionFr },
    data,
  })
  if (!count) return false
  await refreshEventQualitySafely(eventId)
  if (!(await expirePublicDataNow("events"))) {
    console.warn("Spelling retranslation: cached pages refresh within their revalidate window")
  }
  return true
}
