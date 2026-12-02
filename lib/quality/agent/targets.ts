import { formatLongDay } from "@/lib/quality/end-date"

// Client-safe: the panels import the labels and formats.

/** Event fields the assistant may propose a value for; nothing else is ever written. */
export const PROPOSAL_FIELDS = [
  "city",
  "postalCode",
  "location",
  "timeStart",
  "pricingType",
  "email",
  "phone",
  "website",
  "dateEnd",
  "titleFr",
  "descriptionFr",
  "coverImageAltFr",
] as const

export type ProposalField = (typeof PROPOSAL_FIELDS)[number]

export const isProposalField = (value: string): value is ProposalField =>
  (PROPOSAL_FIELDS as readonly string[]).includes(value)

export const PROPOSAL_FIELD_LABELS: Record<ProposalField, string> = {
  city: "Commune",
  postalCode: "Code postal",
  location: "Lieu",
  timeStart: "Heure de début",
  pricingType: "Tarif",
  email: "E-mail",
  phone: "Téléphone",
  website: "Site web",
  dateEnd: "Date de fin",
  titleFr: "Titre",
  descriptionFr: "Description",
  coverImageAltFr: "Texte alternatif de l'image",
}

export type AgentTarget = {
  /** Fields the answer fills; the first one names the target. */
  fields: ProposalField[]
  /** Official communes list, without AI. */
  communes?: boolean
  /** AI reading the event sheet and the organiser's website, or the cover image. */
  ai?: "text" | "vision"
  /** Skip when the rule already suggests a value: the panel applies it in one click. */
  unlessSuggested?: boolean
}

/** What the assistant looks for, per quality rule. */
export const AGENT_TARGETS: Record<string, AgentTarget> = {
  CITY_MISSING: { fields: ["city"], communes: true, ai: "text" },
  CITY_UNKNOWN: { fields: ["city"], ai: "text", unlessSuggested: true },
  POSTAL_CODE_INVALID: { fields: ["postalCode"], communes: true },
  LOCATION_MISSING: { fields: ["location"], ai: "text" },
  TIME_MISSING: { fields: ["timeStart"], ai: "text" },
  PRICING_UNKNOWN: { fields: ["pricingType"], ai: "text" },
  PRICING_TYPE_UNSET: { fields: ["pricingType"], ai: "text" },
  CONTACT_MISSING: { fields: ["email", "phone", "website"], ai: "text" },
  TITLE_PAST_YEAR: { fields: ["titleFr"], ai: "text", unlessSuggested: true },
  DATE_END_BEFORE_START: { fields: ["dateEnd"], ai: "text" },
  DESCRIPTION_MISSING: { fields: ["descriptionFr"], ai: "text" },
  DESCRIPTION_TOO_SHORT: { fields: ["descriptionFr"], ai: "text" },
  COVER_ALT_MISSING: { fields: ["coverImageAltFr"], ai: "vision" },
}

export const AGENT_CODES = Object.keys(AGENT_TARGETS)

/** An open issue the assistant looks for; a rule's own suggestion is applied without it. */
export const isSearchableIssue = (issue: {
  code: string
  suggestion: string | null
  dismissedAt: Date | null
}) => {
  const target = AGENT_TARGETS[issue.code]
  return Boolean(target) && !issue.dismissedAt && !(target.unlessSuggested && issue.suggestion)
}

/** Named sources that are not a web page. */
export const SHEET_SOURCE = "Fiche de l'événement"
export const COMMUNES_SOURCE = "Liste officielle des communes"
export const IMAGE_SOURCE = "Image de couverture (analyse visuelle)"

const PRICING_LABELS: Record<string, string> = { FREE: "Gratuit", PAID: "Payant" }

/** How the panels show a proposed value. */
export const formatProposalValue = (field: string, value: string | null): string => {
  if (!value) return "Introuvable"
  if (field === "dateEnd" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatLongDay(value)
  if (field === "pricingType") return PRICING_LABELS[value] ?? value
  return value
}

export const isWebSource = (source: string) => /^https?:\/\//.test(source)

/** "Élevée": the only proposals an editor may validate in bulk. */
export const HIGH_CONFIDENCE = 0.8

/** Confidence in words, for editors who do not read probabilities. */
export const confidenceLabel = (confidence: number) =>
  confidence >= HIGH_CONFIDENCE ? "élevée" : confidence >= 0.6 ? "moyenne" : "faible"

export const NO_AI_EXPLANATION =
  "L'IA n'est pas disponible sur ce serveur : seule la liste officielle des communes est consultée pour le moment."
