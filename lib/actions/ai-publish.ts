"use server"

import { requireRole } from "@/lib/rbac"
import {
  chatCompletion,
  AI_UNAVAILABLE,
  describeAiError,
  extractJson,
  getAiStatus,
  type AiFeature,
} from "@/lib/ai/client"
import { isUsableImageUrl } from "@/lib/admin/alt-text"
import { generateAltTexts } from "@/lib/ai/alt-text"

export type SEOSuggestion = {
  type: "heading" | "meta" | "keyword" | "structure"
  message: string
  severity: "error" | "warning" | "info"
}

export type A11ySuggestion = {
  type: "heading-order" | "alt-text" | "link-text" | "contrast"
  message: string
  severity: "error" | "warning"
}

export type SpellingCorrection = {
  original: string
  corrected: string
  context: string
}

/** Lets the admin say "AI unavailable" instead of silently showing no issues. */
export const getAiAvailability = async (): Promise<{
  available: boolean
  reason: string | null
}> => {
  const user = await requireRole("EDITOR")
  const status = getAiStatus()
  return { available: status.enabled, reason: user.role === "ADMIN" ? status.reason : null }
}

const askAi = (prompt: string, feature: AiFeature, userId: string): Promise<string> =>
  chatCompletion([{ role: "user", content: prompt }], { feature, userId, json: true })

/** The three checks below return null when they could not run, never an empty "all clear". */
export const checkSEO = async (
  title: string,
  content: string,
  locale: string
): Promise<SEOSuggestion[] | null> => {
  try {
    const user = await requireRole("EDITOR")
    const prompt = `Analyze this ${locale === "fr" ? "French" : "English"} content for SEO issues. Check: heading hierarchy (should not have h1, should start at h2 minimum), meta description quality (50-160 characters), keyword usage, content structure (proper sections, clear hierarchy).

Title: ${title}
Content: ${content}

Return ONLY a valid JSON array of suggestions with this exact structure. Each object MUST have: type (one of: "heading", "meta", "keyword", "structure"), message (string), severity (one of: "error", "warning", "info").

Example format:
[
  {"type": "heading", "message": "...", "severity": "error"},
  {"type": "meta", "message": "...", "severity": "warning"}
]

Write every message in plain French, without technical terms, for someone who edits texts and does not know HTML.
Return empty array [] if no issues found.`

    const response = await askAi(prompt, "seo-check", user.id)
    const parsed = extractJson<unknown>(response)
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export const checkAccessibility = async (content: string): Promise<A11ySuggestion[] | null> => {
  try {
    const user = await requireRole("EDITOR")
    const prompt = `Analyze this HTML/markdown content for WCAG 2.1 accessibility issues. Check:
1. Heading order (the page title is already the h1: headings here start at h2, then h3 in sequence, no skipped level)
2. Images have alt text descriptions
3. Links have descriptive text (avoid "click here", "read more" without context)
4. Proper list structure (ul/ol with li items)
5. Color contrast sufficient for readability

Content: ${content}

Return ONLY a valid JSON array. Each object MUST have: type (one of: "heading-order", "alt-text", "link-text", "contrast"), message (string), severity (one of: "error", "warning").

Example format:
[
  {"type": "heading-order", "message": "...", "severity": "error"},
  {"type": "alt-text", "message": "...", "severity": "warning"}
]

Write every message in plain French, without technical terms, for someone who edits texts and does not know HTML.
Return empty array [] if no issues found.`

    const response = await askAi(prompt, "accessibility-check", user.id)
    const parsed = extractJson<unknown>(response)
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export const checkSpelling = async (
  content: string,
  locale: string
): Promise<SpellingCorrection[] | null> => {
  try {
    const user = await requireRole("EDITOR")
    const prompt = `Check this ${locale === "fr" ? "French" : "English"} text for spelling and grammar errors.

Text: ${content}

Return ONLY a valid JSON array of corrections. Each object MUST have: original (the misspelled word), corrected (the correct form), context (the surrounding sentence where error appears).

Example format:
[
  {"original": "thier", "corrected": "their", "context": "...surrounding sentence..."},
  {"original": "occured", "corrected": "occurred", "context": "...surrounding sentence..."}
]

Return empty array [] if no errors found.`

    const response = await askAi(prompt, "spelling-check", user.id)
    const parsed = extractJson<unknown>(response)
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export const translateMultipleFields = async (
  fields: Record<string, string>,
  fromLang: string,
  toLang: string
): Promise<Record<string, string>> => {
  try {
    const user = await requireRole("EDITOR")
    const entries = Object.entries(fields)
      .filter(([_, v]) => v?.trim())
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n---\n")

    const prompt = `Translate these ${fromLang === "fr" ? "French" : "English"} fields to ${toLang === "en" ? "English" : "French"}. Keep markdown formatting. Return ONLY a valid JSON object with the same field names as keys.

Fields:
${entries}

Example format:
{
  "title": "...",
  "description": "...",
  "pricing": "..."
}

Return ONLY valid JSON, no other text.`

    const response = await askAi(prompt, "translation", user.id)
    const parsed = extractJson<unknown>(response)
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {}
  } catch {
    return {}
  }
}

export type AltTextProposal = { alt: string; altEn: string } | { error: string }

/** Proposes French and English text alternatives for an image; the editor can still edit them. */
export const proposeAltText = async (
  imageUrl: string,
  context: string
): Promise<AltTextProposal> => {
  const user = await requireRole("EDITOR")
  const status = getAiStatus()
  if (!status.enabled) return { error: AI_UNAVAILABLE }
  if (!isUsableImageUrl(imageUrl)) return { error: "Cette image n'est pas accessible." }

  try {
    const { alt } = await generateAltTexts(imageUrl, context, { userId: user.id })
    return alt ? { alt: alt.fr, altEn: alt.en } : { error: "Aucune proposition n'a été générée." }
  } catch (error) {
    return { error: describeAiError(error) }
  }
}
