import { describe, expect, it } from "vitest"
import { dayTimes, formatDuration } from "@/lib/travel-book/schedule"
import type { PlannedStop, RoutableStop } from "@/lib/travel-book/itinerary"
import type { DayRoute } from "@/lib/actions/route-plan"
import type { LngLat } from "@/lib/routing/osrm"

const BAYEUX = { latitude: 49.2782, longitude: -0.7023 }
const FALAISE = { latitude: 48.8955, longitude: -0.1967 }

const stop = (
  id: string,
  timeStart: string | null,
  timeEnd: string | null,
  place: { latitude: number; longitude: number } | null = BAYEUX
): RoutableStop => ({
  id,
  timeStart,
  timeEnd,
  latitude: place?.latitude ?? null,
  longitude: place?.longitude ?? null,
})

const planned = (stops: RoutableStop[]): PlannedStop<RoutableStop>[] =>
  stops.map((event, index) => ({ event, number: index + 1, leg: null }))

const PATH: LngLat[] = [
  [0, 0],
  [1, 1],
]
const leg = (minutes: number, km = 10) => ({ minutes, km, path: PATH })

const route = (stops: string[], legs: number[], fromStart = true, toStart = true): DayRoute => ({
  stops,
  fromStart,
  toStart,
  legs: legs.map((minutes) => leg(minutes)),
})

describe("dayTimes", () => {
  const day = planned([
    stop("a", "14:00", "15:30"),
    stop("b", "16:00", "17:00", FALAISE),
    stop("c", "21:00", "23:30"),
  ])

  it("gives fixed times: leave, each stay, each departure and the way back", () => {
    const times = dayTimes(day, route(["a", "b", "c"], [28, 25, 47, 31]))

    expect(times?.leaveAt).toBe("13:30")
    expect(times?.arriving.a).toEqual({ minutes: 28, km: 10, fromStart: true, leaveAt: "13:30" })
    expect(times?.visits.a).toEqual({
      arrive: "14:00",
      leave: "15:30",
      stay: 90,
      short: false,
      missed: null,
    })
    expect(times?.arriving.b).toMatchObject({ minutes: 25, fromStart: false, leaveAt: "15:30" })
    expect(times?.visits.b).toMatchObject({ arrive: "16:00", leave: "17:00", stay: 60 })
    // The last stop lasts until its end, then the way back.
    expect(times?.arriving.c.leaveAt).toBe("17:00")
    expect(times?.visits.c).toMatchObject({ arrive: "21:00", leave: "23:30", stay: 150 })
    expect(times?.back).toEqual({ minutes: 31, km: 10, leaveAt: "23:30", at: "00:05" })
    expect(times?.total).toEqual({ minutes: 131, km: 40 })
    expect(times?.paths.map((path) => path.back)).toEqual([false, false, false, true])
  })

  it("stays at a long stop until it is time to drive to the next one", () => {
    const long = planned([stop("a", "14:00", "18:00"), stop("b", "16:00", "17:00", FALAISE)])
    const times = dayTimes(long, route(["a", "b"], [20, 25], true, false))
    expect(times?.visits.a).toMatchObject({ arrive: "14:00", leave: "15:35", stay: 95 })
    expect(times?.arriving.b.leaveAt).toBe("15:35")
    expect(times?.visits.b).toMatchObject({ arrive: "16:00", leave: "17:00" })
  })

  it("shares overlapping hours fairly, arriving later at the next stop", () => {
    const overlap = planned([stop("a", "14:00", "16:00"), stop("b", "15:00", "17:00", FALAISE)])
    const times = dayTimes(overlap, route(["a", "b"], [20, 30], true, false))
    expect(times?.visits.a).toMatchObject({ arrive: "14:00", leave: "15:15", stay: 75 })
    expect(times?.visits.b).toMatchObject({ arrive: "15:45", leave: "17:00", stay: 75 })
    expect(times?.visits.a.short || times?.visits.b.short).toBe(false)
  })

  it("does not depend on when the visitor looks, only on the stops' hours", () => {
    const first = dayTimes(day, route(["a", "b", "c"], [28, 25, 47, 31]))
    const again = dayTimes(day, route(["a", "b", "c"], [28, 25, 47, 31]))
    expect(again).toEqual(first)
    // A longer drive from home only moves the departure from home.
    const farther = dayTimes(day, route(["a", "b", "c"], [58, 25, 47, 31]))
    expect(farther?.leaveAt).toBe("13:00")
    expect(farther?.visits).toEqual(first?.visits)
  })

  it("warns about a short stay when two stops start together", () => {
    const clash = planned([stop("a", "14:00", "16:00"), stop("b", "14:00", "15:00", FALAISE)])
    const times = dayTimes(clash, route(["a", "b"], [20, 30], true, false))
    expect(times?.visits.a).toMatchObject({ leave: "14:15", stay: 15, short: true })
    expect(times?.visits.b).toMatchObject({ arrive: "14:45", leave: "15:00", short: true })
  })

  it("does not call a whole short stop a short stay", () => {
    const brief = planned([stop("a", "20:00", "20:20")])
    expect(dayTimes(brief, route(["a"], [15, 15]))?.visits.a).toMatchObject({
      stay: 20,
      short: false,
    })
  })

  it("skips a stop already over when the visitor can get there", () => {
    const over = planned([
      stop("a", "14:00", "18:00"),
      stop("b", "14:00", "14:30", FALAISE),
      stop("c", "19:00", "20:00"),
    ])
    const times = dayTimes(over, route(["a", "b", "c"], [20, 45, 45, 20]))
    expect(times?.visits.b).toMatchObject({
      stay: 0,
      missed: { end: "14:30", earliest: "14:45" },
    })
    // The other stops do not lose time for it.
    expect(times?.visits.a).toMatchObject({ arrive: "14:00", leave: "17:30" })
    expect(times?.visits.c).toMatchObject({ arrive: "19:00", leave: "20:00" })
    // The route still passes there, on the way to the next stop.
    expect(times?.arriving.b).toMatchObject({ leaveAt: "17:30" })
    expect(times?.arriving.c).toMatchObject({ leaveAt: "18:15" })
  })

  it("assumes two hours for a stop without an end, and keeps the next stop's start", () => {
    const open = planned([stop("a", "14:00", null), stop("b", "17:00", "18:00", FALAISE)])
    const times = dayTimes(open, route(["a", "b"], [20, 30], true, false))
    expect(times?.visits.a).toMatchObject({ arrive: "14:00", leave: "16:00", stay: 120 })
    expect(times?.visits.b).toMatchObject({ arrive: "17:00", leave: "18:00" })
  })

  it("starts at the first stop without a start point, and has no way back", () => {
    const times = dayTimes(day, route(["a", "b", "c"], [25, 47], false, false))
    expect(times?.leaveAt).toBeNull()
    expect(times?.back).toBeNull()
    expect(times?.arriving.a).toBeUndefined()
    expect(times?.visits.a).toMatchObject({ arrive: "14:00", leave: "15:30" })
    expect(times?.arriving.b).toMatchObject({ minutes: 25, leaveAt: "15:30" })
  })

  it("comes back past midnight from an evening stop ending after midnight", () => {
    const late = planned([stop("a", "22:00", "03:00")])
    const times = dayTimes(late, route(["a"], [20, 40]))
    expect(times?.leaveAt).toBe("21:40")
    expect(times?.visits.a).toMatchObject({ arrive: "22:00", leave: "03:00", stay: 300 })
    expect(times?.back).toMatchObject({ leaveAt: "03:00", at: "03:40" })
  })

  it("has no time to leave nor to be back when the last stop has no end", () => {
    const open = planned([stop("a", "10:00", null)])
    const times = dayTimes(open, route(["a"], [20, 40]))
    expect(times?.visits.a).toMatchObject({ arrive: "10:00", leave: null, stay: null })
    expect(times?.back).toMatchObject({ leaveAt: null, at: null })
  })

  it("gives only road times when the first stop has no start time", () => {
    const untimed = planned([stop("a", null, null), stop("b", "16:00", "17:00", FALAISE)])
    const times = dayTimes(untimed, route(["a", "b"], [20, 30], true, false))
    expect(times?.leaveAt).toBeNull()
    expect(times?.visits).toEqual({})
    expect(times?.arriving.b).toMatchObject({ minutes: 30, leaveAt: null })
  })

  it("ignores an answer for another order of stops or with missing legs", () => {
    expect(dayTimes(day, route(["b", "a", "c"], [28, 25, 47, 31]))).toBeNull()
    expect(dayTimes(day, route(["a", "b", "c"], [28, 25, 47]))).toBeNull()
    expect(dayTimes(day, null)).toBeNull()
  })

  it("skips the stops without a position", () => {
    const partly = planned([
      stop("a", "14:00", "15:00"),
      stop("x", "15:30", null, null),
      stop("c", "21:00", null),
    ])
    const times = dayTimes(partly, route(["a", "c"], [28, 40, 30]))
    expect(times?.arriving.c.minutes).toBe(40)
    expect(times?.visits.x).toBeUndefined()
  })
})

describe("formatDuration", () => {
  it("writes road times as people say them", () => {
    expect(formatDuration(35, "fr")).toBe("35 min")
    expect(formatDuration(65, "fr")).toBe("1 h 05")
    expect(formatDuration(65, "en")).toBe("1 h 5 min")
    expect(formatDuration(120, "fr")).toBe("2 h")
  })
})
