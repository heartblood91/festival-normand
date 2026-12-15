import { cleanPlaceLabel } from "@/lib/geo/place-search"

/**
 * Where the visitor sets off from, kept in this browser. Only its position rounded to about
 * 100 m reaches the server, for the theoretical road times (lib/actions/route-plan.ts).
 */
export const START_POINT_STORAGE_KEY = "pel:travel-book-start"

// Four decimals (about 10 m) are plenty for a driving estimate and keep less of a home address.
const COORDINATE_DECIMALS = 4

export type StartPoint = {
  /** Town or address picked in the search; null for the device position. */
  label: string | null
  latitude: number
  longitude: number
}

const isLatitude = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 90

const isLongitude = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 180

const round = (value: number) => Number(value.toFixed(COORDINATE_DECIMALS))

/** A valid start point, or null when the coordinates or the label cannot be trusted. */
export const toStartPoint = (
  coordinates: { latitude: unknown; longitude: unknown },
  label: unknown = null
): StartPoint | null => {
  if (!isLatitude(coordinates.latitude) || !isLongitude(coordinates.longitude)) return null
  if (label !== null && typeof label !== "string") return null
  const cleaned = label === null ? null : cleanPlaceLabel(label)
  if (cleaned === "") return null
  return {
    label: cleaned,
    latitude: round(coordinates.latitude),
    longitude: round(coordinates.longitude),
  }
}

/** Reads the localStorage value; corrupted or foreign data means no start point. */
export const parseStartPoint = (raw: string | null): StartPoint | null => {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
    const { label = null, latitude, longitude } = parsed as Record<string, unknown>
    return toStartPoint({ latitude, longitude }, label)
  } catch {
    return null
  }
}
