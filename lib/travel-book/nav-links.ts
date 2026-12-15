import type { NavApp } from "@/lib/travel-book/trip-prefs"

type Point = { latitude: number; longitude: number }

// Documented deep links: no key, no billing, they open the app on phones.
const GOOGLE_BASE = "https://www.google.com/maps/dir/"
const APPLE_BASE = "https://maps.apple.com/directions"
const APPLE_LEGACY_BASE = "https://maps.apple.com/"
const WAZE_BASE = "https://waze.com/ul"
/** Google Maps accepts at most nine waypoints between the origin and the destination. */
export const MAX_WAYPOINTS = 9
/** Stops one link can hold when the day ends at the last one: nine waypoints and the destination. */
export const MAX_LINK_STOPS = MAX_WAYPOINTS + 1

export type DayRouteLink = {
  app: Exclude<NavApp, "waze">
  href: string
  /** Stops the link covers, fewer than the day's located stops when it was capped. */
  stops: number
}

const coordinates = ({ latitude, longitude }: Point) =>
  `${Number(latitude.toFixed(5))},${Number(longitude.toFixed(5))}`

/**
 * Driving directions through the day's stops, in order, in Google Maps or Apple Plans. With
 * `back`, the route returns to the start point, so every stop becomes a waypoint. Without a
 * start point the origin is left out: the app then starts from the visitor's position, which
 * is what a visitor opening the link on the road needs. Waze guides to one place at a time:
 * it has no day link, see legLink.
 */
export const dayRouteLink = (
  app: NavApp,
  stops: Point[],
  start: Point | null,
  back = false
): DayRouteLink | null => {
  if (stops.length === 0 || app === "waze") return null
  const loop = back && start !== null
  const included = stops.slice(0, loop ? MAX_WAYPOINTS : MAX_LINK_STOPS)
  const destination = loop ? start : included[included.length - 1]
  const waypoints = loop ? included : included.slice(0, -1)

  if (app === "apple") {
    const params = new URLSearchParams()
    if (start) params.set("source", coordinates(start))
    params.set("destination", coordinates(destination))
    waypoints.forEach((waypoint) => params.append("waypoint", coordinates(waypoint)))
    params.set("mode", "driving")
    return { app, href: `${APPLE_BASE}?${params}`, stops: included.length }
  }

  const params = new URLSearchParams({ api: "1" })
  if (start) params.set("origin", coordinates(start))
  params.set("destination", coordinates(destination))
  if (waypoints.length > 0) params.set("waypoints", waypoints.map(coordinates).join("|"))
  params.set("travelmode", "driving")
  return { app, href: `${GOOGLE_BASE}?${params}`, stops: included.length }
}

/**
 * Driving directions to one place, from wherever the visitor opens the link: one link per leg,
 * opened when leaving the previous stop, starts the guidance right away. Apple Plans gets its
 * long-standing address form, which every version of the app reads.
 */
export const legLink = (app: NavApp, point: Point) => {
  const destination = coordinates(point)
  if (app === "waze") {
    return `${WAZE_BASE}?${new URLSearchParams({ ll: destination, navigate: "yes" })}`
  }
  if (app === "apple") {
    return `${APPLE_LEGACY_BASE}?${new URLSearchParams({ daddr: destination, dirflg: "d" })}`
  }
  return `${GOOGLE_BASE}?${new URLSearchParams({ api: "1", destination, travelmode: "driving" })}`
}
