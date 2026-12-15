import {
  hhmm,
  isLocated,
  startMinutes,
  timeWindow,
  type PlannedStop,
  type RoutableStop,
} from "@/lib/travel-book/itinerary"
import type { DayRoute } from "@/lib/actions/route-plan"
import type { LngLat } from "@/lib/routing/osrm"

export type RoadLeg = {
  minutes: number
  km: number
  /** Leg from the start point, not from a previous stop. */
  fromStart: boolean
  /** Set when the road time does not fit between the previous stop and this one. */
  tight: { fromTime: string; fromEnds: boolean; toTime: string } | null
}

export type DayTimes = {
  /** Road leg that reaches each routed stop, by event id. */
  arriving: Record<string, RoadLeg>
  /** "HH:MM" to leave the start point to be at the first stop when it starts. */
  leaveAt: string | null
  /** The way back to the start point after the last stop. */
  back: {
    minutes: number
    km: number
    /** "HH:MM" the last stop ends, when known. */
    after: string | null
    /** "HH:MM" back at the start point when staying until the end. */
    at: string | null
  } | null
  total: { minutes: number; km: number }
  /** Road traces to draw, the way back apart. */
  paths: { path: LngLat[]; back: boolean }[]
}

const FIVE_MINUTES = 5

/**
 * Theoretical times of one day, from the road legs of the routing server. Null when the
 * route does not match the day's located stops (an answer for an older order of stops).
 */
export const dayTimes = <T extends RoutableStop>(
  stops: PlannedStop<T>[],
  route: DayRoute | null
): DayTimes | null => {
  if (!route) return null
  const located = stops.map(({ event }) => event).filter(isLocated)
  if (located.map((event) => event.id).join(",") !== route.stops.join(",")) return null
  const expected = located.length - 1 + (route.fromStart ? 1 : 0) + (route.toStart ? 1 : 0)
  if (located.length === 0 || route.legs.length !== expected) return null

  const offset = route.fromStart ? 0 : 1
  const arriving: Record<string, RoadLeg> = {}
  located.forEach((event, index) => {
    const leg = route.legs[index - offset]
    if (!leg) return
    const previous = index > 0 ? located[index - 1] : null
    const window = previous ? timeWindow(previous, event) : null
    arriving[event.id] = {
      minutes: leg.minutes,
      km: leg.km,
      fromStart: previous === null,
      tight:
        window && leg.minutes > window.arrive - window.leave
          ? { fromTime: hhmm(window.leave), fromEnds: window.fromEnds, toTime: hhmm(window.arrive) }
          : null,
    }
  })

  const first = located[0]
  const firstStart = startMinutes(first.timeStart)
  const leaveAt =
    route.fromStart && firstStart !== null
      ? hhmm(Math.floor((firstStart - route.legs[0].minutes) / FIVE_MINUTES) * FIVE_MINUTES)
      : null

  const last = located[located.length - 1]
  const backLeg = route.toStart ? route.legs[route.legs.length - 1] : null
  const lastBegins = startMinutes(last.timeStart)
  const lastEnds = startMinutes(last.timeEnd)
  // An end before the start is past midnight.
  const endsAt =
    lastEnds === null
      ? null
      : lastBegins !== null && lastEnds < lastBegins
        ? lastEnds + 1440
        : lastEnds
  const back = backLeg
    ? {
        minutes: backLeg.minutes,
        km: backLeg.km,
        after: endsAt === null ? null : hhmm(endsAt),
        at:
          endsAt === null
            ? null
            : hhmm(Math.ceil((endsAt + backLeg.minutes) / FIVE_MINUTES) * FIVE_MINUTES),
      }
    : null

  return {
    arriving,
    leaveAt,
    back,
    total: {
      minutes: route.legs.reduce((sum, leg) => sum + leg.minutes, 0),
      km: Math.round(route.legs.reduce((sum, leg) => sum + leg.km, 0)),
    },
    paths: route.legs.map((leg, index) => ({
      path: leg.path,
      back: route.toStart && index === route.legs.length - 1,
    })),
  }
}

/** "35 min", "1 h 05" or "2 h": road time as people say it. */
export const formatDuration = (minutes: number, locale: string) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  if (rest === 0) return `${hours} h`
  return locale === "en" ? `${hours} h ${rest} min` : `${hours} h ${String(rest).padStart(2, "0")}`
}
