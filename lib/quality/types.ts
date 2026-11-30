import type { Department, PricingType } from "@prisma/client"

export type QualitySeverityValue = "ERROR" | "WARNING" | "INFO"

/** Event fields an issue can point to; each maps to a control of the admin form. */
export type QualityField =
  | "titleFr"
  | "descriptionFr"
  | "location"
  | "city"
  | "postalCode"
  | "department"
  | "coordinates"
  | "dateStart"
  | "dateEnd"
  | "timeStart"
  | "pricingType"
  | "email"
  | "phone"
  | "website"
  | "coverImage"
  | "coverImageAltFr"

export type QualityEventInput = {
  id: string
  titleFr: string
  descriptionFr: string
  location: string
  city: string
  postalCode: string
  department: Department
  dateStart: Date
  dateEnd: Date | null
  timeStart: string | null
  pricingType: PricingType
  pricingFr: string | null
  email: string | null
  phone: string | null
  website: string | null
  latitude: number | null
  longitude: number | null
  coverImage: string | null
  coverImageAltFr: string | null
  /** Last failed automatic description of the cover. */
  coverImageAltFailedAt: Date | null
  tourinsoftId: string | null
  textsCorrectedAt: Date | null
  /** Stored AI proofreading of the editor's texts (lib/quality/spelling.ts). */
  spellingCheck: unknown
}

export type QualityContext = {
  /** Current festival edition, ISO Paris days. */
  edition: { year: number; dateStart: string; dateEnd: string }
  /** Whether an AI provider can describe images on this server. */
  aiAvailable: boolean
}

export type DetectedIssue = {
  code: string
  severity: QualitySeverityValue
  field: QualityField
  /** Unique per event: the code, plus the other event for duplicates. */
  key: string
  messageFr: string
  messageEn: string
  /** Replacement value for `field`, shown to the editor, never applied without them. */
  suggestion?: string
  /** The checked values: a dismissal only holds while they stay the same. */
  fingerprint: string
  relatedEventId?: string
}
