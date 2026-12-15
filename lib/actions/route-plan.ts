"use server"

import { prisma } from "@/lib/prisma"
import { clientKey, createRateLimiter } from "@/lib/rate-limit"
import { publicEventWhere } from "@/lib/queries/visibility"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import { MAX_STOPS, MAX_STOPS_PER_DAY, isEventId } from "@/lib/travel-book/favorites"
import { drivingLegs, routingBaseUrl, type RouteLeg, type RoutePoint } from "@/lib/routing/osrm"

// Public visitor action (no login): it routes between published events and one start point,
// so no requireRole guard applies. The start point is rounded before it leaves the server.

export type DayRoute = {
  /** Located stops the legs go through, in the visitor's order. */
  stops: string[]
  fromStart: boolean
  toStart: boolean
  legs: RouteLeg[]
}

export type RoutePlanResult =
  | { status: "ok"; days: (DayRoute | null)[] }
  | { status: "off" | "invalid" | "limited" }

const MAX_DAYS = 7
// Metropolitan France: visitors may set off from home, far from Normandy.
const START_BOUNDS = { minLatitude: 41, maxLatitude: 51.6, minLongitude: -5.6, maxLongitude: 9.9 }
// About 100 m: enough for a driving time, and keeps less of a home address.
const START_DECIMALS = 3

const isRateLimited = createRateLimiter({ name: "route-plan", windowMs: 10 * 60_000, max: 30 })

const toStart = (value: unknown): RoutePoint | null => {
  if (!value || typeof value !== "object") return null
  const { latitude, longitude } = value as Record<string, unknown>
  if (typeof latitude !== "number" || typeof longitude !== "number") return null
  if (
    !(latitude >= START_BOUNDS.minLatitude && latitude <= START_BOUNDS.maxLatitude) ||
    !(longitude >= START_BOUNDS.minLongitude && longitude <= START_BOUNDS.maxLongitude)
  )
    return null
  return {
    latitude: Number(latitude.toFixed(START_DECIMALS)),
    longitude: Number(longitude.toFixed(START_DECIMALS)),
  }
}

const toDays = (value: unknown): string[][] | null => {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_DAYS) return null
  const days = value.map((day) =>
    Array.isArray(day) && day.length <= MAX_STOPS_PER_DAY && day.every(isEventId)
      ? (day as string[])
      : null
  )
  if (days.some((day) => day === null)) return null
  const ids = (days as string[][]).flat()
  return ids.length <= MAX_STOPS && new Set(ids).size === ids.length ? (days as string[][]) : null
}

/**
 * Road legs of each day of a parcours, from the optional start point through the located
 * stops (in the order given) and back to the start when asked. A day the routing server
 * cannot answer comes back as null: the page then shows it without road times.
 */
export const planRoutes = async (input: unknown): Promise<RoutePlanResult> => {
  if (!routingBaseUrl()) return { status: "off" }
  const { start: rawStart, returnToStart, days: rawDays } = (input ?? {}) as Record<string, unknown>
  const days = toDays(rawDays)
  const hasStart = rawStart !== null && rawStart !== undefined
  const start = hasStart ? toStart(rawStart) : null
  if (!days || (hasStart && !start) || typeof returnToStart !== "boolean")
    return { status: "invalid" }
  if (await isRateLimited(await clientKey())) return { status: "limited" }

  const events = await prisma.event.findMany({
    where: { ...(await publicEventWhere()), id: { in: days.flat() } },
    select: { id: true, latitude: true, longitude: true },
  })
  const located = new Map(
    events
      .filter(isInNormandyBounds)
      .map((event) => [
        event.id,
        { latitude: event.latitude as number, longitude: event.longitude as number },
      ])
  )

  const routed = await Promise.all(
    days.map(async (ids): Promise<DayRoute | null> => {
      const stops = ids.filter((id) => located.has(id))
      if (stops.length === 0) return null
      const points = [
        ...(start ? [start] : []),
        ...stops.map((id) => located.get(id) as RoutePoint),
        ...(start && returnToStart ? [start] : []),
      ]
      const legs = await drivingLegs(points)
      return legs
        ? { stops, fromStart: start !== null, toStart: !!start && returnToStart, legs }
        : null
    })
  )
  return { status: "ok", days: routed }
}
