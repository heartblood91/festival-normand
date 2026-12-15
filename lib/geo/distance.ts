type Point = { latitude: number; longitude: number }

const EARTH_RADIUS_KM = 6371

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** Great-circle ("as the crow flies") distance in kilometres. */
export const distanceKm = (a: Point, b: Point) => {
  const dLat = toRadians(b.latitude - a.latitude)
  const dLng = toRadians(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}

/** Whole kilometres for display: the visitor's position is itself rounded to about 1 km. */
export const roundDistanceKm = (km: number) => Math.max(1, Math.round(km))
