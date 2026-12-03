import { cleanAltProposal } from "@/lib/admin/alt-text"
import { findCommune } from "@/lib/quality/communes"
import { comparisonKey } from "@/lib/quality/text"
import type { ProposalField } from "@/lib/quality/agent/targets"

const NORMANDY_POSTAL_PREFIXES = ["14", "27", "50", "61", "76"]
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i
const PHONE = /^(?:\+33\s?\(?0?\)?|0)\s?[1-9](?:[\s.-]?\d{2}){4}$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
// Festival events last a weekend: a later end is a misreading.
const MAX_EVENT_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

export const MIN_PROPOSED_DESCRIPTION = 120
export const MAX_PROPOSED_DESCRIPTION = 1200

/** Lowercase, single spaces, straight quotes: quotes copied from a page still match. */
export const normalizeForQuote = (text: string) =>
  text
    .normalize("NFC")
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()

/** The quote really is in the source text, so the value can be checked by a human. */
export const quoteInSource = (quote: string | null | undefined, source: string): boolean => {
  if (!quote) return false
  const needle = normalizeForQuote(quote.replace(/^["«\s]+|["»\s]+$/g, ""))
  return needle.length >= 3 && normalizeForQuote(source).includes(needle)
}

export type ValidationContext = {
  /** Paris day of the event start (yyyy-mm-dd). */
  startDay: string
  /** The current French title, for title proposals. */
  titleFr: string
  departmentCode?: string
}

const addDays = (isoDay: string, days: number) =>
  new Date(new Date(`${isoDay}T12:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10)

const cleanTime = (value: string): string | null => {
  const match = value.trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?$/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2] ?? "0")
  if (hours > 23 || minutes > 59) return null
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
}

const cleanUrl = (value: string): string | null => {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    if (!url.hostname.includes(".")) return null
    return url.toString()
  } catch {
    return null
  }
}

/**
 * The value as it would be stored, or null when it cannot be right for the field.
 * Towns must be official Normandy communes, dates within the event's weekend.
 */
export const validateProposalValue = (
  field: ProposalField,
  raw: unknown,
  context: ValidationContext
): string | null => {
  if (typeof raw !== "string") return null
  const value = raw.trim()
  if (!value || /^introuvable$/i.test(value)) return null
  switch (field) {
    case "city": {
      const commune = findCommune(value, { departmentCode: context.departmentCode })
      return commune?.name ?? null
    }
    case "postalCode":
      return /^\d{5}$/.test(value) && NORMANDY_POSTAL_PREFIXES.includes(value.slice(0, 2))
        ? value
        : null
    case "location":
      return value.length >= 2 && value.length <= 150 && !value.includes("\n") ? value : null
    case "timeStart":
      return cleanTime(value)
    case "pricingType":
      return value === "FREE" || value === "PAID" ? value : null
    case "email":
      return EMAIL.test(value) ? value.toLowerCase() : null
    case "phone":
      return PHONE.test(value) ? value : null
    case "website":
      return cleanUrl(value)
    case "dateEnd":
      return ISO_DAY.test(value) &&
        value >= context.startDay &&
        value <= addDays(context.startDay, MAX_EVENT_DAYS)
        ? value
        : null
    case "titleFr":
      return value.length >= 3 && value.length <= 150 && value !== context.titleFr.trim()
        ? value
        : null
    case "descriptionFr":
      return value.length >= MIN_PROPOSED_DESCRIPTION && value.length <= MAX_PROPOSED_DESCRIPTION
        ? value
        : null
    case "coverImageAltFr":
      return cleanAltProposal(value) || null
  }
}

export const clampConfidence = (value: unknown, max = 0.95): number => {
  const number = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(number)) return 0.5
  return Math.round(Math.min(max, Math.max(0, number)) * 100) / 100
}

const digits = (text: string) => text.replace(/\D/g, "")

/**
 * Short factual values must be visible in their quote, so a model cannot cite
 * a real sentence and return a value it made up.
 */
export const valueSupportedByQuote = (
  field: ProposalField,
  value: string,
  quote: string
): boolean => {
  const haystack = normalizeForQuote(quote)
  switch (field) {
    case "email":
      return haystack.includes(value.toLowerCase())
    case "phone":
      return digits(quote).includes(digits(value).replace(/^33/, "0").slice(-9))
    case "website":
      return haystack.includes(new URL(value).hostname.replace(/^www\./, ""))
    case "city":
      return comparisonKey(quote).includes(comparisonKey(value))
    case "postalCode":
      return quote.includes(value)
    case "timeStart": {
      const [hours, minutes] = value.split(":").map(Number)
      const pattern =
        minutes === 0
          ? new RegExp(`(^|\\D)0?${hours}\\s*(h|:|heures?)`, "i")
          : new RegExp(`(^|\\D)0?${hours}\\s*(h|:)\\s*${String(minutes).padStart(2, "0")}`, "i")
      return pattern.test(quote)
    }
    case "dateEnd": {
      const day = Number(value.slice(8, 10))
      return new RegExp(`(^|\\D)(${day}|${String(day).padStart(2, "0")})(\\D|$)`).test(quote)
    }
    default:
      return true
  }
}
