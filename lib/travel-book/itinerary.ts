import { distanceKm } from "@/lib/geo/distance"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import type { TravelBookGroup } from "@/lib/travel-book/favorites"
import { dayRouteLink, type DayRouteLink } from "@/lib/travel-book/google-maps"

export type Point = { latitude: number; longitude: number }

export type RoutableStop = {
  id: string
  timeStart: string | null
  latitude: number | null
  longitude: number | null
}

/** Roads are longer than the straight line: about 30 % in the Normandy countryside. */
export const ROAD_FACTOR = 1.3
/** Average speed between villages, towns and slow access roads. */
export const ROAD_SPEED_KMH = 50
const MINUTE_STEP = 5
/** Two stops closer than this share a venue: no drive between them. */
const SAME_PLACE_KM = 0.3

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)/

/** Minutes after midnight of a "HH:MM" start time; null when the stop has no usable time. */
export const startMinutes = (time: string | null | undefined): number | null => {
  const match = time ? TIME_PATTERN.exec(time) : null
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** Only coordinates inside Normandy are trusted, as on the maps: (0, 0) and typos stay out. */
export const isLocated = <T extends RoutableStop>(
  stop: T
): stop is T & { latitude: number; longitude: number } => isInNormandyBounds(stop)

/** The stops that may come next: the earliest fixed time (ties included) and every untimed stop. */
const nextCandidates = <T extends RoutableStop>(remaining: T[]) => {
  const times = remaining.map((stop) => startMinutes(stop.timeStart))
  const timed = times.filter((time): time is number => time !== null)
  const earliest = timed.length > 0 ? Math.min(...timed) : null
  return remaining.filter((_, index) => times[index] === null || times[index] === earliest)
}

const pickNext = <T extends RoutableStop>(candidates: T[], from: Point | null): T => {
  // A timed stop without a position keeps its place in time: distance cannot judge it.
  const unlocatedTimed = candidates.find((stop) => !isLocated(stop))
  if (unlocatedTimed || from === null) return unlocatedTimed ?? candidates[0]
  return candidates.reduce((best, stop) =>
    distanceKm(from, stop as Point) < distanceKm(from, best as Point) ? stop : best
  )
}

const nearestNeighbour = <T extends RoutableStop>(stops: T[], start: Point | null, first?: T) => {
  const route: T[] = []
  let remaining = stops
  let from = start
  const visit = (stop: T) => {
    route.push(stop)
    remaining = remaining.filter((other) => other !== stop)
    if (isLocated(stop)) from = stop
  }
  if (first) visit(first)
  while (remaining.length > 0) visit(pickNext(nextCandidates(remaining), from))
  return route
}

/** Straight-line kilometres along the route, between the stops that have a position. */
const routeLength = (route: RoutableStop[]) =>
  route
    .filter(isLocated)
    .reduce(
      (total, stop, index, located) =>
        index === 0 ? 0 : total + distanceKm(located[index - 1], stop),
      0
    )

/**
 * Orders one day's stops. Stops with a start time keep their chronological order; stops
 * without one (and stops sharing a time) go by nearest neighbour from the previous point,
 * starting from the start point when there is one. Without a start point, every stop that
 * could come first is tried and the shortest route wins. Untimed stops without a position
 * cannot be placed and close the day. Ties keep the input order, so the result is stable.
 */
export const orderDayStops = <T extends RoutableStop>(stops: T[], start: Point | null): T[] => {
  const unplaceable = stops.filter(
    (stop) => startMinutes(stop.timeStart) === null && !isLocated(stop)
  )
  const placeable = stops.filter((stop) => !unplaceable.includes(stop))
  if (start || placeable.length < 2) return [...nearestNeighbour(placeable, start), ...unplaceable]

  const routes = nextCandidates(placeable).map((first) => nearestNeighbour(placeable, null, first))
  const shortest = routes.reduce((best, route) =>
    routeLength(route) < routeLength(best) - 1e-9 ? route : best
  )
  return [...shortest, ...unplaceable]
}

export type TravelEstimate = {
  /** Rounded road kilometres; 0 when both stops share a venue. */
  km: number
  /** Rounded to 5-minute steps; 0 when both stops share a venue. */
  minutes: number
  samePlace: boolean
}

/**
 * A rough drive between two points: straight line × ROAD_FACTOR at ROAD_SPEED_KMH, in
 * 5-minute steps and whole kilometres. Never a routing service: no key, no cost, no tracking.
 */
export const estimateTravel = (from: Point, to: Point): TravelEstimate => {
  const straight = distanceKm(from, to)
  if (straight < SAME_PLACE_KM) return { km: 0, minutes: 0, samePlace: true }
  const road = straight * ROAD_FACTOR
  const minutes = Math.round(((road / ROAD_SPEED_KMH) * 60) / MINUTE_STEP) * MINUTE_STEP
  return {
    km: Math.max(1, Math.round(road)),
    minutes: Math.max(MINUTE_STEP, minutes),
    samePlace: false,
  }
}

/** Adds the legs as shown, so the day's total matches the figures the visitor reads. */
export const sumEstimates = (legs: TravelEstimate[]): TravelEstimate | null =>
  legs.length === 0
    ? null
    : legs.reduce(
        (total, leg) => ({
          km: total.km + leg.km,
          minutes: total.minutes + leg.minutes,
          samePlace: total.samePlace && leg.samePlace,
        }),
        { km: 0, minutes: 0, samePlace: true }
      )

export type PlannedStop<T> = {
  event: T
  /** Restarts at 1 every day, as on the map. */
  number: number
  /** Drive from the previous stop, or from the start point for the first stop. */
  leg: TravelEstimate | null
}

export type DayPlan<T> = {
  key: string
  /** Day label; null for the stops without a date. */
  label: string | null
  stops: PlannedStop<T>[]
  total: TravelEstimate | null
  route: DayRouteLink | null
}

/** Orders, numbers and estimates every day of a parcours grouped by date. */
export const planTravelBook = <T extends RoutableStop>(
  groups: TravelBookGroup<T>[],
  start: Point | null
): DayPlan<T>[] =>
  groups.map((group) => {
    const ordered = orderDayStops(group.events, start)
    const stops = ordered.map((event, index) => {
      const previous = index === 0 ? start : ordered[index - 1]
      const leg =
        previous && isLocated(event) && (index === 0 || isLocated(ordered[index - 1]))
          ? estimateTravel(previous as Point, event)
          : null
      return { event, number: index + 1, leg }
    })
    return {
      key: group.key,
      label: group.label,
      stops,
      total: sumEstimates(stops.flatMap((stop) => (stop.leg ? [stop.leg] : []))),
      route: dayRouteLink(ordered.filter(isLocated), start),
    }
  })
