import { toLocalDateInput } from "@/lib/admin/form-status"
import { QUALITY_RULES } from "@/lib/quality/rules"
import { comparisonKey } from "@/lib/quality/text"
import type { DetectedIssue } from "@/lib/quality/types"

export type DuplicateCandidate = {
  id: string
  titleFr: string
  location: string
  city: string
  postalCode: string
  department: string
  dateStart: Date
}

// Addresses every village shares: on their own they do not identify a site.
const GENERIC_LOCATION =
  /^(l |le |la )?(bourg|centre bourg|centre ville|eglise|place de l eglise|rue de l eglise|mairie|place de la mairie)$/

const filled = (value: string) => value.trim().length > 0

const samePlace = (a: DuplicateCandidate, b: DuplicateCandidate) => {
  const location = comparisonKey(a.location)
  const sameLocation = filled(location) && location === comparisonKey(b.location)
  const sameCity = filled(a.city) && comparisonKey(a.city) === comparisonKey(b.city)
  if (sameCity) return sameLocation || comparisonKey(a.titleFr) === comparisonKey(b.titleFr)
  // One of them lacks its town: the postal code and a precise address decide.
  const samePostalCode = filled(a.postalCode) && a.postalCode.trim() === b.postalCode.trim()
  return samePostalCode && sameLocation && !GENERIC_LOCATION.test(location)
}

/** Same Paris day, same department and the same place (address or title). */
export const isDuplicate = (a: DuplicateCandidate, b: DuplicateCandidate): boolean =>
  a.id !== b.id &&
  a.department === b.department &&
  toLocalDateInput(a.dateStart) === toLocalDateInput(b.dateStart) &&
  samePlace(a, b)

const fingerprintOf = (event: DuplicateCandidate) =>
  [event.titleFr, event.location, event.city, toLocalDateInput(event.dateStart)].join("|")

export const duplicateIssue = (
  event: DuplicateCandidate,
  other: DuplicateCandidate
): DetectedIssue => ({
  code: "DUPLICATE",
  severity: QUALITY_RULES.DUPLICATE.severity,
  field: QUALITY_RULES.DUPLICATE.field,
  key: `DUPLICATE:${other.id}`,
  messageFr: `Même lieu et même date que « ${other.titleFr} »${other.city ? ` (${other.city})` : ""}.`,
  messageEn: `Same place and date as "${other.titleFr}"${other.city ? ` (${other.city})` : ""}.`,
  // Either side changing (date moved, venue renamed) re-opens a dismissed duplicate.
  fingerprint: [fingerprintOf(event), fingerprintOf(other)].sort().join("||"),
  relatedEventId: other.id,
})

/** Duplicate issues of `event` against the other events of the same night. */
export const detectDuplicates = (
  event: DuplicateCandidate,
  candidates: DuplicateCandidate[]
): DetectedIssue[] =>
  candidates
    .filter((other) => isDuplicate(event, other))
    .map((other) => duplicateIssue(event, other))
