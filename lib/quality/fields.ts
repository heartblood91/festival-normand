import { formatLongDay } from "@/lib/quality/end-date"
import type { QualityField, QualitySeverityValue } from "@/lib/quality/types"

// Client-safe: no communes list here, the admin form imports it.

/** Label and the DOM id of the admin event form control each field points to. */
export const QUALITY_FIELDS: Record<QualityField, { labelFr: string; targetId: string }> = {
  titleFr: { labelFr: "Titre", targetId: "titleFr" },
  descriptionFr: { labelFr: "Description", targetId: "event-description-fr" },
  location: { labelFr: "Lieu", targetId: "addressAutocomplete" },
  city: { labelFr: "Ville", targetId: "city" },
  postalCode: { labelFr: "Code postal", targetId: "postalCode" },
  department: { labelFr: "Département", targetId: "department" },
  coordinates: { labelFr: "Position", targetId: "addressAutocomplete" },
  dateStart: { labelFr: "Date de début", targetId: "dateStart" },
  dateEnd: { labelFr: "Date de fin", targetId: "dateEnd" },
  timeStart: { labelFr: "Heure de début", targetId: "timeStart" },
  pricingType: { labelFr: "Tarif", targetId: "pricingType" },
  email: { labelFr: "E-mail", targetId: "email" },
  phone: { labelFr: "Téléphone", targetId: "phone" },
  website: { labelFr: "Site web", targetId: "website" },
  coverImage: { labelFr: "Image", targetId: "event-cover" },
  coverImageAltFr: { labelFr: "Texte alternatif", targetId: "coverImageAltFr" },
}

export const isQualityField = (value: string): value is QualityField =>
  Object.hasOwn(QUALITY_FIELDS, value)

/** Fields whose suggestion an editor may apply in one click. */
export const SUGGESTION_FIELDS = ["titleFr", "city", "postalCode", "website", "dateEnd"] as const

export type SuggestionField = (typeof SUGGESTION_FIELDS)[number]

export const isSuggestionField = (value: string): value is SuggestionField =>
  (SUGGESTION_FIELDS as readonly string[]).includes(value)

/** Prisma data for a suggestion; dates are ISO days, saved like the form does. */
export const suggestionData = (field: SuggestionField, value: string) =>
  field === "dateEnd" ? { dateEnd: new Date(value) } : { [field]: value }

/** How the panel and the overview show a suggestion. */
export const formatSuggestion = (field: string, value: string) =>
  field === "dateEnd" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatLongDay(value) : value

export const SEVERITIES: QualitySeverityValue[] = ["ERROR", "WARNING", "INFO"]

export const SEVERITY_LABELS: Record<QualitySeverityValue, string> = {
  ERROR: "Erreur",
  WARNING: "À vérifier",
  INFO: "Conseil",
}

/** Badge colours on the dark admin: red, amber, sky. */
export const SEVERITY_CLASSES: Record<QualitySeverityValue, string> = {
  ERROR: "border-red-400/40 bg-red-500/15 text-red-200",
  WARNING: "border-amber-400/40 bg-amber-500/15 text-foreground",
  INFO: "border-sky-400/30 bg-sky-500/10 text-foreground",
}

const FOCUSABLE = "input, select, textarea, [contenteditable='true']"

/** Puts the caret in the control behind `targetId`, or on the section itself. */
export const focusQualityTarget = (targetId: string): boolean => {
  const target = document.getElementById(targetId)
  if (!target) return false
  const control = target.matches(FOCUSABLE)
    ? target
    : (target.querySelector<HTMLElement>(`${FOCUSABLE}, button`) ?? target)
  target.scrollIntoView({ behavior: "smooth", block: "center" })
  control.focus({ preventScroll: true })
  return true
}
