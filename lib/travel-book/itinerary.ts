import { distanceKm } from "@/lib/geo/distance"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import type { TravelBookGroup } from "@/lib/travel-book/favorites"
import { dayRouteLink, type DayRouteLink } from "@/lib/travel-book/nav-links"
import { DEFAULT_TRIP_PREFS, type TripPrefs } from "@/lib/travel-book/trip-prefs"

export type Point = { latitude: number; longitude: number }

export type RoutableStop = {
  id: string
  timeStart: string | null
  timeEnd?: string | null
  latitude: number | null
  longitude: number | null
}

/**
 * Faster than any real drive between two venues, measured on the straight line: when even this
 * does not fit between two stops, the gap is surely too short. Only used to warn, never shown.
 */
export const OPTIMISTIC_SPEED_KMH = 80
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

export type TightLeg = {
  /** Whole straight-line kilometres between the two stops. */
  km: number
  /** "HH:MM" the previous stop ends, or starts when its end is unknown or overlaps this one. */
  fromTime: string
  fromEnds: boolean
  /** "HH:MM" this stop starts. */
  toTime: string
}

/** Between two stops of a day: same venue, a gap too short to drive, or nothing worth saying. */
export type Leg = { samePlace: true; tight: null } | { samePlace: false; tight: TightLeg }

/** "HH:MM" of minutes after midnight; past midnight wraps to the next day's clock. */
export const hhmm = (minutes: number) => {
  const clock = ((Math.round(minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}`
}

export type TimeWindow = {
  /** Minutes after midnight the visitor can leave the previous stop. */
  leave: number
  /** Minutes after midnight the next stop starts. */
  arrive: number
  /** True when `leave` is the previous stop's end, false when it is its start. */
  fromEnds: boolean
}

/**
 * Time to get from one stop to the next: from the end of the previous stop (its start when the
 * end is unknown, past midnight or after the next stop starts) to the next stop's start.
 * Null when either stop has no start time.
 */
export const timeWindow = (previous: RoutableStop, next: RoutableStop): TimeWindow | null => {
  const begins = startMinutes(previous.timeStart)
  const arrive = startMinutes(next.timeStart)
  if (begins === null || arrive === null) return null
  const ends = startMinutes(previous.timeEnd)
  const fromEnds = ends !== null && ends > begins && ends <= arrive
  return { leave: fromEnds ? ends : begins, arrive, fromEnds }
}

/**
 * The fallback when no road times are available (routing off or down): this only flags a gap
 * that even an optimistic straight-line drive cannot fit, from the end of the previous stop
 * (its start when the end is unknown, past midnight or after this stop starts).
 */
export const legBetween = (previous: RoutableStop, next: RoutableStop): Leg | null => {
  if (!isLocated(previous) || !isLocated(next)) return null
  const km = distanceKm(previous, next)
  if (km < SAME_PLACE_KM) return { samePlace: true, tight: null }

  const window = timeWindow(previous, next)
  if (!window) return null
  const { leave, arrive, fromEnds } = window
  if ((km / OPTIMISTIC_SPEED_KMH) * 60 <= arrive - leave) return null
  return {
    samePlace: false,
    tight: {
      km: Math.max(1, Math.round(km)),
      fromTime: hhmm(leave),
      fromEnds,
      toTime: hhmm(arrive),
    },
  }
}

export type PlannedStop<T> = {
  event: T
  /** Restarts at 1 every day, as on the map. */
  number: number
  /** What to say between the previous stop and this one; null for the first stop. */
  leg: Leg | null
}

export type DayPlan<T> = {
  key: string
  /** Day label; null for the stops without a date. */
  label: string | null
  stops: PlannedStop<T>[]
  route: DayRouteLink | null
}

/** Orders and numbers every day of a parcours grouped by date, with its navigation link. */
export const planTravelBook = <T extends RoutableStop>(
  groups: TravelBookGroup<T>[],
  start: Point | null,
  trip: TripPrefs = DEFAULT_TRIP_PREFS
): DayPlan<T>[] =>
  groups.map((group) => {
    const ordered = orderDayStops(group.events, start)
    return {
      key: group.key,
      label: group.label,
      stops: ordered.map((event, index) => ({
        event,
        number: index + 1,
        leg: index === 0 ? null : legBetween(ordered[index - 1], event),
      })),
      route: dayRouteLink(trip.navApp, ordered.filter(isLocated), start, trip.returnToStart),
    }
  })
