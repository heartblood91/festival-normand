import {
  hhmm,
  isLocated,
  startMinutes,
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
  /** "HH:MM" to set off on this leg; null when the day has no fixed times. */
  leaveAt: string | null
}

export type StopVisit = {
  /** "HH:MM" on site. */
  arrive: string
  /** "HH:MM" to leave; null for a last stop whose end is unknown. */
  leave: string | null
  /** Minutes on site; null when the stay is open-ended. */
  stay: number | null
  /** Under SHORT_STAY on site, and less than the stop lasts: its hours clash with its neighbours'. */
  short: boolean
  /** The stop ends before the visitor can get there, at the earliest: no stay. */
  missed: { end: string; earliest: string } | null
}

export type DayTimes = {
  /** Road leg that reaches each routed stop, by event id. */
  arriving: Record<string, RoadLeg>
  /** Time on site at each routed stop, by event id; empty when the first stop has no start time. */
  visits: Record<string, StopVisit>
  /** "HH:MM" to leave the start point to be at the first stop when it starts. */
  leaveAt: string | null
  /** The way back to the start point after the last stop. */
  back: {
    minutes: number
    km: number
    /** "HH:MM" to leave the last stop, when known. */
    leaveAt: string | null
    /** "HH:MM" back at the start point. */
    at: string | null
  } | null
  total: { minutes: number; km: number }
  /** Road traces to draw, the way back apart. */
  paths: { path: LngLat[]; back: boolean }[]
}

const FIVE_MINUTES = 5
/** Below this, a stay is worth a warning (unless the stop itself is shorter). */
export const SHORT_STAY = 30
/** How long a stop without an end time is assumed to last, to share the day fairly. */
const OPEN_STAY = 120
const DAY = 1440

const floor5 = (minutes: number) => Math.floor(minutes / FIVE_MINUTES) * FIVE_MINUTES
const ceil5 = (minutes: number) => Math.ceil(minutes / FIVE_MINUTES) * FIVE_MINUTES

/** End of a stop in minutes after midnight of its start; an end before the start is past midnight. */
const endMinutes = (stop: RoutableStop) => {
  const begins = startMinutes(stop.timeStart)
  const ends = startMinutes(stop.timeEnd)
  if (ends === null || ends === begins) return null
  return begins !== null && ends < begins ? ends + DAY : ends
}

type Window = { start: number | null; end: number | null; legIn: number }

/** Arrival after leaving the previous stop: at the start when the drive fits, else rounded up. */
const arrival = (window: Window, leftAt: number) => {
  const reached = leftAt + window.legIn
  return window.start !== null && reached <= window.start ? window.start : ceil5(reached)
}

type Walk = { arrive: number[]; leave: number[] }

/**
 * Walks the day giving every stop `stay` minutes and leaving right after, so the next stop is
 * reached as soon as that allows. Null when a stop would be left after its latest time.
 */
const walk = (
  windows: Window[],
  stay: number,
  latest: number[],
  skipped: boolean[]
): Walk | null => {
  const arrive: number[] = []
  const leave: number[] = []
  for (const [index, window] of windows.entries()) {
    const at = index === 0 ? (window.start ?? 0) : arrival(window, leave[index - 1])
    // A skipped stop is only driven through.
    const goes = skipped[index] ? at : at + stay
    if (!skipped[index] && goes > latest[index]) return null
    arrive.push(at)
    leave.push(goes)
  }
  return { arrive, leave }
}

type Visits = {
  arrive: number[]
  /** Null for a last stop whose end is unknown. */
  leave: (number | null)[]
  earliest: number[]
  skipped: boolean[]
}

/**
 * Fixed times of one day, in minutes after midnight. They follow the stops' hours, never the
 * moment the visitor looks: the first stop is reached when it starts, then the shortest stay of
 * the day is made as long as possible, so stops whose hours overlap share their time fairly.
 * Each stop then keeps every minute left before the drive to the next one, and the last stop
 * lasts until its end. A stop that ends before the visitor can get there gets no stay.
 */
const planVisits = (windows: Window[]): Visits => {
  const count = windows.length
  const unlimited = new Array<number>(count).fill(Infinity)
  // The earliest arrivals, staying nowhere: a stop already over by then cannot be visited.
  const rush = walk(windows, 0, unlimited, new Array<boolean>(count).fill(false)) as Walk
  const skipped = windows.map(({ end }, index) => end !== null && rush.arrive[index] >= end)
  const latest = windows.map(({ start, end }, index) =>
    end !== null
      ? end
      : Math.max((start ?? rush.arrive[index]) + OPEN_STAY, rush.arrive[index] + SHORT_STAY)
  )

  // Staying 0 minutes always fits once the missed stops are skipped: search the longest stay.
  let low = 0
  let high = DAY / FIVE_MINUTES
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (walk(windows, middle * FIVE_MINUTES, latest, skipped)) low = middle
    else high = middle - 1
  }
  const fair = walk(windows, low * FIVE_MINUTES, latest, skipped) as Walk

  // The latest arrival at each stop that keeps every later time. A missed stop is only driven
  // through, so it passes on the deadline of the stop after it.
  const deadline = new Array<number>(count).fill(Infinity)
  for (let index = count - 1; index > 0; index--) {
    deadline[index] = !skipped[index]
      ? fair.arrive[index]
      : index === count - 1
        ? Infinity
        : floor5(deadline[index + 1] - windows[index + 1].legIn)
  }

  // Leaving later keeps the next arrivals as long as the drive still fits.
  const arrive = [...fair.arrive]
  const leave: (number | null)[] = [...fair.leave]
  for (const [index, window] of windows.entries()) {
    if (skipped[index]) {
      const previous = leave[index - 1] as number
      arrive[index] = index === 0 ? arrive[index] : arrival(window, previous)
      leave[index] = arrive[index]
    } else if (index === count - 1) {
      leave[index] = window.end
    } else {
      const lastChance = floor5(
        Math.min(latest[index], deadline[index + 1] - windows[index + 1].legIn)
      )
      leave[index] = Math.max(fair.leave[index], lastChance)
    }
  }

  return { arrive, leave, earliest: rush.arrive, skipped }
}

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
  const legIn = (index: number) => route.legs[index - offset]
  const windows: Window[] = located.map((event, index) => ({
    start: startMinutes(event.timeStart),
    end: endMinutes(event),
    legIn: legIn(index)?.minutes ?? 0,
  }))
  // Fixed times need the first stop's start: everything else follows from it.
  const plan = windows[0].start === null ? null : planVisits(windows)
  const time = (minutes: number | null | undefined) =>
    minutes === null || minutes === undefined ? null : hhmm(minutes)

  const leaveHome = plan && route.fromStart ? floor5(plan.arrive[0] - route.legs[0].minutes) : null
  const arriving: Record<string, RoadLeg> = {}
  const visits: Record<string, StopVisit> = {}
  located.forEach((event, index) => {
    const leg = legIn(index)
    if (leg) {
      arriving[event.id] = {
        minutes: leg.minutes,
        km: leg.km,
        fromStart: index === 0,
        leaveAt: time(index === 0 ? leaveHome : plan?.leave[index - 1]),
      }
    }
    if (!plan) return
    const { start, end } = windows[index]
    const arrive = plan.arrive[index]
    const leave = plan.leave[index]
    const stay = leave === null ? null : leave - arrive
    const length = end === null ? Infinity : end - (start ?? arrive)
    visits[event.id] = {
      arrive: hhmm(arrive),
      leave: time(leave),
      stay,
      short: !plan.skipped[index] && stay !== null && stay < Math.min(SHORT_STAY, length),
      missed:
        plan.skipped[index] && end !== null
          ? { end: hhmm(end), earliest: hhmm(plan.earliest[index]) }
          : null,
    }
  })

  const backLeg = route.toStart ? route.legs[route.legs.length - 1] : null
  const lastLeave = plan ? plan.leave[plan.leave.length - 1] : null
  const back = backLeg
    ? {
        minutes: backLeg.minutes,
        km: backLeg.km,
        leaveAt: time(lastLeave),
        at: lastLeave === null ? null : hhmm(ceil5(lastLeave + backLeg.minutes)),
      }
    : null

  return {
    arriving,
    visits,
    leaveAt: time(leaveHome),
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
