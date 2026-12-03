import { toLocalDateInput } from "@/lib/admin/form-status"
import { descriptionToPlainText } from "@/lib/events/description"
import { fetchPublicPage } from "@/lib/events/fetch-public-page"
import { SHEET_SOURCE } from "@/lib/quality/agent/targets"
import type { QualityEventInput } from "@/lib/quality/types"

// Enough for a venue page; the model reads less and costs less.
const MAX_PAGE_TEXT = 15_000

export type AgentEvent = QualityEventInput & { organizer: string | null }

export type SourceText = {
  /** "fiche" or "site": what the model cites. */
  id: "fiche" | "site"
  /** What the editor sees: the sheet's name or the page URL. */
  label: string
  text: string
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

/** Visible text of a page: no scripts, styles or markup, one line per block. */
export const htmlToText = (html: string): string =>
  html
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/?(p|div|br|li|h[1-6]|tr|section|article|header|footer)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (entity, name: string) => {
      if (name.startsWith("#x")) return String.fromCodePoint(parseInt(name.slice(2), 16))
      if (name.startsWith("#")) return String.fromCodePoint(Number(name.slice(1)))
      return ENTITIES[name.toLowerCase()] ?? entity
    })
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")

/** The event's own fields, labelled so a quote can be found back in them. */
export const sheetText = (event: AgentEvent): string =>
  [
    `Titre : ${event.titleFr}`,
    `Description : ${descriptionToPlainText(event.descriptionFr)}`,
    `Lieu : ${event.location}`,
    `Commune : ${event.city}`,
    `Code postal : ${event.postalCode}`,
    `Date de début : ${toLocalDateInput(event.dateStart)}`,
    `Date de fin : ${event.dateEnd ? toLocalDateInput(event.dateEnd) : ""}`,
    `Heure de début : ${event.timeStart ?? ""}`,
    `Tarifs : ${event.pricingFr ?? ""}`,
    `Organisateur : ${event.organizer ?? ""}`,
    `E-mail : ${event.email ?? ""}`,
    `Téléphone : ${event.phone ?? ""}`,
    `Site web : ${event.website ?? ""}`,
  ]
    .filter((line) => !line.endsWith(": "))
    .join("\n")

const publicHttpUrl = (value: string | null) => {
  if (!value) return null
  try {
    const url = new URL(value.trim())
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null
  } catch {
    return null
  }
}

/**
 * The sheet, plus the organiser's website when it has one. The page goes through
 * fetchPublicPage (public addresses only, size and time caps); a page that cannot
 * be read is skipped, never guessed.
 */
export const loadSources = async (event: AgentEvent, withWebsite: boolean) => {
  const sources: SourceText[] = [{ id: "fiche", label: SHEET_SOURCE, text: sheetText(event) }]
  const website = withWebsite ? publicHttpUrl(event.website) : null
  let websiteError: string | null = null
  if (website) {
    try {
      const page = await fetchPublicPage(website)
      const text = htmlToText(page.html).slice(0, MAX_PAGE_TEXT)
      if (text) sources.push({ id: "site", label: page.url, text })
    } catch (error) {
      websiteError = error instanceof Error ? error.message : "page illisible"
    }
  }
  return { sources, websiteError }
}
