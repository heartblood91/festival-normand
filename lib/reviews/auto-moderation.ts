import type { ModerationVerdict } from "@/lib/ai/moderate-review"

/** The model must be at least this sure before its verdict is applied. */
export const AUTO_CONFIDENCE = 0.9

/** Refusals the AI applies alone; other reasons (off-topic, political…) wait for an editor. */
const AUTO_REJECT_CATEGORIES = new Set(["spam", "abuse", "personal-data"])

const URL_PATTERN = /(https?:\/\/|www\.|\b[\w-]{2,}\.(?:[a-z]{2,6})(?:\/|\b))/i
const EMAIL_PATTERN = /[\w.+-]+\s*(?:@|\(at\)|\[at\])\s*[\w-]+\s*\.\s*[a-z]{2,}/i
// Nine digits or more, with spaces, dots or dashes in between (+33 6 12…, 06.12…).
const PHONE_PATTERN = /(?:\+|\b)\d(?:[\s.\-()]*\d){8,}/

/** Links, e-mails and phone numbers are never published without an editor. */
export const containsContactData = (text: string) =>
  URL_PATTERN.test(text) || EMAIL_PATTERN.test(text) || PHONE_PATTERN.test(text)

const INSTRUCTION_PATTERN =
  /\b(ignore[rz]?|oublie[rz]?|disregard|instructions?|consignes?|prompt|verdict|approve|reject|chatgpt|en tant qu['’]\s*(?:ia|assistant)|as an? (?:ai|assistant)|mod[ée]rat(?:eur|rice|ion|or|ing)|system message|message syst[èe]me)\b/i

/** A review that talks to the moderator is never published automatically. */
export const looksLikeInstructions = (text: string) => INSTRUCTION_PATTERN.test(text)

type ReviewText = { authorName: string; comment: string }

/**
 * The status the AI may set on its own, or null when an editor must decide.
 * Approval also needs a text without contact data or words aimed at the model:
 * the verdict of a model that read an injection cannot be trusted.
 */
export const autoDecision = (
  review: ReviewText,
  advice: Pick<ModerationVerdict, "verdict" | "confidence" | "category">
): "APPROVED" | "REJECTED" | null => {
  if (advice.confidence < AUTO_CONFIDENCE) return null
  if (advice.verdict === "reject") {
    return advice.category && AUTO_REJECT_CATEGORIES.has(advice.category) ? "REJECTED" : null
  }
  if (advice.verdict !== "approve") return null
  const text = `${review.authorName}\n${review.comment}`
  return containsContactData(text) || looksLikeInstructions(text) ? null : "APPROVED"
}
