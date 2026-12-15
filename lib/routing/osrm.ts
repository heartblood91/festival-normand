export type RoutePoint = { latitude: number; longitude: number }

/** [longitude, latitude], the order of GeoJSON and map libraries. */
export type LngLat = [number, number]

export type RouteLeg = {
  /** Whole minutes by road, at least 1. */
  minutes: number
  /** Kilometres by road, one decimal. */
  km: number
  /** Simplified road trace of this leg. */
  path: LngLat[]
}

const TIMEOUT_MS = 8_000
const MAX_BYTES = 1_000_000
/** The public FOSSGIS server allows one request per second: keep a margin. */
const UPSTREAM_SPACING_MS = 1_100
/** A visitor waits for the whole day plan: past this queue, the day goes without times. */
const MAX_QUEUE_WAIT_MS = 6_000
const CACHE_TTL_MS = 60 * 60 * 1_000
const CACHE_MAX_ENTRIES = 500
const COORDINATE_DECIMALS = 4

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value)

const isLngLat = (value: unknown): value is LngLat =>
  Array.isArray(value) && value.length >= 2 && isFiniteNumber(value[0]) && isFiniteNumber(value[1])

const squaredDistance = (a: LngLat, b: LngLat) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2

/**
 * Cuts the route's trace into one piece per leg, at the vertex nearest to each snapped stop.
 * Searching forward only keeps a loop (start = end) from cutting at its own beginning.
 */
export const splitPath = (path: LngLat[], stops: LngLat[]): LngLat[][] => {
  if (stops.length < 2 || path.length < 2) return []
  const cuts = [0]
  for (const stop of stops.slice(1, -1)) {
    const from = cuts[cuts.length - 1]
    let best = from
    for (let index = from; index < path.length; index += 1) {
      if (squaredDistance(path[index], stop) < squaredDistance(path[best], stop)) best = index
    }
    cuts.push(best)
  }
  cuts.push(path.length - 1)
  return cuts.slice(1).map((cut, index) => path.slice(cuts[index], cut + 1))
}

/** The legs of an OSRM /route answer, or null when it is not the expected shape. */
export const parseOsrmRoute = (body: unknown, points: number): RouteLeg[] | null => {
  if (!body || typeof body !== "object") return null
  const { code, routes, waypoints } = body as Record<string, unknown>
  if (code !== "Ok" || !Array.isArray(routes) || !Array.isArray(waypoints)) return null
  const route = routes[0] as Record<string, unknown> | undefined
  const legs = route?.legs
  const geometry = route?.geometry as Record<string, unknown> | undefined
  if (!Array.isArray(legs) || legs.length !== points - 1 || waypoints.length !== points) return null
  const coordinates = geometry?.coordinates
  if (!Array.isArray(coordinates) || !coordinates.every(isLngLat)) return null
  const snapped = waypoints.map((waypoint) => (waypoint as Record<string, unknown>)?.location)
  if (!snapped.every(isLngLat)) return null

  const paths = splitPath(coordinates as LngLat[], snapped as LngLat[])
  const parsed = legs.map((leg, index) => {
    const { duration, distance } = (leg ?? {}) as Record<string, unknown>
    if (!isFiniteNumber(duration) || !isFiniteNumber(distance) || duration < 0 || distance < 0)
      return null
    return {
      minutes: Math.max(1, Math.round(duration / 60)),
      km: Math.round(distance / 100) / 10,
      path: paths[index] ?? [],
    }
  })
  return parsed.every((leg) => leg !== null) ? (parsed as RouteLeg[]) : null
}

const coordinatesKey = (points: RoutePoint[]) =>
  points
    .map(
      ({ latitude, longitude }) =>
        `${longitude.toFixed(COORDINATE_DECIMALS)},${latitude.toFixed(COORDINATE_DECIMALS)}`
    )
    .join(";")

const cache = new Map<string, { at: number; legs: RouteLeg[] }>()

const remember = (key: string, legs: RouteLeg[]) => {
  cache.delete(key)
  cache.set(key, { at: Date.now(), legs })
  // Maps iterate in insertion order: the first keys are the oldest.
  while (cache.size > CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value as string)
}

const recall = (key: string) => {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return hit.legs
}

// One shared slot for the whole process: the upstream limit is per server, not per visitor.
let nextSlot = 0

/** Waits for the next free upstream slot; false when the queue is too long to wait for. */
const takeSlot = async () => {
  const now = Date.now()
  const wait = Math.max(0, nextSlot - now)
  if (wait > MAX_QUEUE_WAIT_MS) return false
  nextSlot = Math.max(now, nextSlot) + UPSTREAM_SPACING_MS
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  return true
}

/** Test hook: forget cached routes and the upstream queue. */
export const resetRoutingState = () => {
  cache.clear()
  nextSlot = 0
}

/** OSRM base URL (up to the profile, e.g. https://routing.openstreetmap.de/routed-car); null when off. */
export const routingBaseUrl = () => {
  const raw = process.env.ROUTING_URL?.trim()
  if (!raw) return null
  try {
    const url = new URL(raw)
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString().replace(/\/+$/, "")
      : null
  } catch {
    return null
  }
}

const USER_AGENT = process.env.ROUTING_USER_AGENT?.trim() || "pierres-en-lumieres-routing/1.0"

/**
 * Driving legs through the points, in order, from the OSRM server in ROUTING_URL.
 * Null when routing is off, the server is busy or down, or the answer cannot be trusted:
 * the parcours then simply shows no road times.
 */
export const drivingLegs = async (points: RoutePoint[]): Promise<RouteLeg[] | null> => {
  const base = routingBaseUrl()
  if (!base || points.length < 2) return null
  const key = coordinatesKey(points)
  const cached = recall(key)
  if (cached) return cached
  if (!(await takeSlot())) return null

  try {
    const response = await fetch(
      `${base}/route/v1/driving/${key}?overview=simplified&geometries=geojson&steps=false`,
      {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      }
    )
    if (!response.ok) return null
    const text = await response.text()
    if (text.length > MAX_BYTES) return null
    const legs = parseOsrmRoute(JSON.parse(text), points.length)
    if (legs) remember(key, legs)
    return legs
  } catch {
    return null
  }
}
