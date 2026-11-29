import type { PricingType } from "@prisma/client"
import { descriptionToPlainText } from "@/lib/events/description"
import { toLocalDateInput } from "@/lib/admin/form-status"

/**
 * Fields the editor can own against Tourinsoft. Once an editor changes one, the
 * sync stops overwriting it and records a pending change when the feed changes
 * it too. The pricing types use their existing `…SetByEditor` locks as markers.
 */
export const TRACKED_FIELDS = [
  "titleFr",
  "descriptionFr",
  "location",
  "city",
  "postalCode",
  "department",
  "coordinates",
  "dateStart",
  "dateEnd",
  "timeStart",
  "timeEnd",
  "pricingFr",
  "pricingType",
  "childrenPricingType",
  "organizer",
  "email",
  "phone",
  "website",
] as const

export type TrackedField = (typeof TRACKED_FIELDS)[number]

export const isTrackedField = (value: string): value is TrackedField =>
  (TRACKED_FIELDS as readonly string[]).includes(value)

/** Fields whose marker is a pricing lock, not an entry of `editorEditedFields`. */
const LOCK_FIELDS = {
  pricingType: "pricingTypeSetByEditor",
  childrenPricingType: "childrenPricingTypeSetByEditor",
} as const

type LockField = keyof typeof LOCK_FIELDS

export const isLockField = (field: TrackedField): field is LockField => field in LOCK_FIELDS

export const TRACKED_FIELD_LABELS: Record<TrackedField, string> = {
  titleFr: "Titre",
  descriptionFr: "Description",
  location: "Lieu",
  city: "Ville",
  postalCode: "Code postal",
  department: "Département",
  coordinates: "Position sur la carte",
  dateStart: "Date de début",
  dateEnd: "Date de fin",
  timeStart: "Heure de début",
  timeEnd: "Heure de fin",
  pricingFr: "Tarifs",
  pricingType: "Tarif tout public",
  childrenPricingType: "Tarif enfants",
  organizer: "Organisateur",
  email: "E-mail",
  phone: "Téléphone",
  website: "Site web",
}

/** The tracked columns of an event, as stored. */
export type TrackedValues = {
  titleFr: string
  descriptionFr: string
  location: string
  city: string
  postalCode: string
  department: string
  latitude: number | null
  longitude: number | null
  dateStart: Date
  dateEnd: Date | null
  timeStart: string | null
  timeEnd: string | null
  pricingFr: string | null
  pricingType: PricingType
  childrenPricingType: PricingType
  organizer: string | null
  email: string | null
  phone: string | null
  website: string | null
}

export type TrackedMarkers = {
  editorEditedFields: string[]
  pricingTypeSetByEditor: boolean
  childrenPricingTypeSetByEditor: boolean
}

/** One display string per tracked field; "" stands for no value. */
export type TrackedSnapshot = Record<TrackedField, string>

const text = (value: string | null | undefined) => value?.trim() ?? ""

// The form sends 0,0 when the map has no pin.
const coordinates = (latitude: number | null, longitude: number | null) =>
  latitude === null || longitude === null || (latitude === 0 && longitude === 0)
    ? ""
    : `${latitude}, ${longitude}`

/** Display strings of the tracked fields; dates are Paris days (yyyy-mm-dd). */
export const encodeTracked = (values: TrackedValues): TrackedSnapshot => ({
  titleFr: text(values.titleFr),
  descriptionFr: text(values.descriptionFr),
  location: text(values.location),
  city: text(values.city),
  postalCode: text(values.postalCode),
  department: values.department,
  coordinates: coordinates(values.latitude, values.longitude),
  dateStart: toLocalDateInput(values.dateStart),
  dateEnd: values.dateEnd ? toLocalDateInput(values.dateEnd) : "",
  timeStart: text(values.timeStart).slice(0, 5),
  timeEnd: text(values.timeEnd).slice(0, 5),
  pricingFr: text(values.pricingFr),
  pricingType: values.pricingType,
  childrenPricingType: values.childrenPricingType,
  organizer: text(values.organizer),
  email: text(values.email),
  phone: text(values.phone),
  website: text(values.website),
})

const COORDINATE_TOLERANCE = 1e-6

const parseCoordinates = (value: string) => {
  const [latitude, longitude] = value.split(",").map((part) => Number(part.trim()))
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null
}

const collapse = (value: string) => value.replace(/\s+/g, " ").trim()

/** Same value for a reader: descriptions compare as text, pins within a few centimetres. */
export const sameTrackedValue = (field: TrackedField, a: string, b: string): boolean => {
  if (field === "descriptionFr") {
    return collapse(descriptionToPlainText(a)) === collapse(descriptionToPlainText(b))
  }
  if (field === "coordinates") {
    if (a === "" || b === "") return a === b
    const pinA = parseCoordinates(a)
    const pinB = parseCoordinates(b)
    if (!pinA || !pinB) return a === b
    return (
      Math.abs(pinA.latitude - pinB.latitude) < COORDINATE_TOLERANCE &&
      Math.abs(pinA.longitude - pinB.longitude) < COORDINATE_TOLERANCE
    )
  }
  return collapse(a) === collapse(b)
}

export const isEditorEdited = (markers: TrackedMarkers, field: TrackedField): boolean =>
  isLockField(field) ? markers[LOCK_FIELDS[field]] : markers.editorEditedFields.includes(field)

/** Tracked fields whose value differs between two encodings. */
export const changedTrackedFields = (
  before: TrackedSnapshot,
  after: TrackedSnapshot
): TrackedField[] =>
  TRACKED_FIELDS.filter((field) => !sameTrackedValue(field, before[field], after[field]))

export const readSnapshot = (value: unknown): Partial<TrackedSnapshot> | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return Object.fromEntries(
    Object.entries(value).filter(
      ([field, entry]) => isTrackedField(field) && typeof entry === "string"
    )
  ) as Partial<TrackedSnapshot>
}

export type FieldDecision =
  /** Not owned by the editor: the feed value is written. */
  | { field: TrackedField; action: "apply" }
  /** Owned by the editor and nothing new upstream: nothing to do. */
  | { field: TrackedField; action: "keep" }
  /** The editor already has the feed's value: close any pending change. */
  | { field: TrackedField; action: "in-sync" }
  /** Owned by the editor and changed upstream: ask the editor. */
  | {
      field: TrackedField
      action: "pending"
      previousValue: string | null
      editorValue: string
      upstreamValue: string
    }

/**
 * What a sync does with each tracked field of an offer that changed upstream.
 * `baseline` holds the feed values seen at the last sync (null before the first
 * one). Without a baseline, a differing field cannot be told apart from a local
 * edit, so it is never overwritten silently: it becomes a pending change.
 */
export const planUpstreamChanges = ({
  current,
  upstream,
  baseline,
  markers,
}: {
  current: TrackedSnapshot
  upstream: TrackedSnapshot
  baseline: Partial<TrackedSnapshot> | null
  markers: TrackedMarkers
}): FieldDecision[] =>
  TRACKED_FIELDS.map((field): FieldDecision => {
    const edited = isEditorEdited(markers, field)
    if (sameTrackedValue(field, current[field], upstream[field])) {
      return { field, action: edited ? "in-sync" : "apply" }
    }
    const known = baseline?.[field]
    // An unlocked pricing type always follows the feed, even before a baseline.
    if (!edited && (known !== undefined || isLockField(field))) return { field, action: "apply" }
    if (known !== undefined && sameTrackedValue(field, known, upstream[field])) {
      return { field, action: "keep" }
    }
    return {
      field,
      action: "pending",
      previousValue: known ?? null,
      editorValue: current[field],
      upstreamValue: upstream[field],
    }
  })

// Texts differ from the feed once proofread by AI: their markers come from the
// migration (copy ≠ source and never corrected). Pricing types have their locks.
const TEXT_FIELDS: TrackedField[] = ["titleFr", "descriptionFr"]

/**
 * Fields an unchanged offer proves were edited locally: the feed did not move
 * since the last import, so any difference comes from the admin. Used once, to
 * seed the markers of events imported before they existed.
 */
export const locallyEditedFields = (
  current: TrackedSnapshot,
  upstream: TrackedSnapshot
): TrackedField[] =>
  changedTrackedFields(upstream, current).filter(
    (field) => !isLockField(field) && !TEXT_FIELDS.includes(field)
  )
