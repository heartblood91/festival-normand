type Point = { latitude: number; longitude: number }

// Documented "Maps URLs" deep link: no key, no billing, opens the app on phones.
const DIRECTIONS_BASE = "https://www.google.com/maps/dir/"
/** Google Maps accepts at most nine waypoints between the origin and the destination. */
export const GOOGLE_MAPS_MAX_WAYPOINTS = 9
/** Stops one link can hold: nine waypoints and the destination. */
export const GOOGLE_MAPS_MAX_STOPS = GOOGLE_MAPS_MAX_WAYPOINTS + 1

export type DayRouteLink = {
  href: string
  /** Stops the link covers, fewer than the day's located stops when it was capped. */
  stops: number
}

const coordinates = ({ latitude, longitude }: Point) =>
  `${Number(latitude.toFixed(5))},${Number(longitude.toFixed(5))}`

/**
 * Driving directions through the day's stops, in order. Without a start point the origin is
 * left out: Google Maps then starts from the visitor's current position, which is what a
 * visitor opening the link on the road needs, and still routes to the first stop.
 */
export const dayRouteLink = (stops: Point[], start: Point | null): DayRouteLink | null => {
  if (stops.length === 0) return null
  const included = stops.slice(0, GOOGLE_MAPS_MAX_STOPS)
  const destination = included[included.length - 1]
  const waypoints = included.slice(0, -1)
  const params = new URLSearchParams({ api: "1" })
  if (start) params.set("origin", coordinates(start))
  params.set("destination", coordinates(destination))
  if (waypoints.length > 0) params.set("waypoints", waypoints.map(coordinates).join("|"))
  params.set("travelmode", "driving")
  return { href: `${DIRECTIONS_BASE}?${params}`, stops: included.length }
}
