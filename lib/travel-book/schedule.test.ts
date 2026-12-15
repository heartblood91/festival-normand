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

  it("tells when to leave, how long each drive takes and when the visitor is back", () => {
    const times = dayTimes(day, route(["a", "b", "c"], [28, 25, 47, 31]))

    expect(times?.leaveAt).toBe("13:30")
    expect(times?.arriving.a).toMatchObject({ minutes: 28, fromStart: true, tight: null })
    expect(times?.arriving.b).toMatchObject({ minutes: 25, fromStart: false, tight: null })
    expect(times?.back).toEqual({ minutes: 31, km: 10, after: "23:30", at: "00:05" })
    expect(times?.total).toEqual({ minutes: 131, km: 40 })
    expect(times?.paths.map((path) => path.back)).toEqual([false, false, false, true])
  })

  it("flags a drive longer than the gap between two stops", () => {
    const times = dayTimes(day, route(["a", "b", "c"], [28, 35, 47, 31]))
    expect(times?.arriving.b.tight).toEqual({ fromTime: "15:30", fromEnds: true, toTime: "16:00" })
  })

  it("starts at the first stop without a start point, and has no way back", () => {
    const times = dayTimes(day, route(["a", "b", "c"], [25, 47], false, false))
    expect(times?.leaveAt).toBeNull()
    expect(times?.back).toBeNull()
    expect(times?.arriving.a).toBeUndefined()
    expect(times?.arriving.b.minutes).toBe(25)
  })

  it("comes back past midnight from an evening stop ending after midnight", () => {
    const late = planned([stop("a", "22:00", "00:30")])
    expect(dayTimes(late, route(["a"], [20, 40]))?.back).toMatchObject({
      after: "00:30",
      at: "01:10",
    })
  })

  it("has no return time when the last stop has no end", () => {
    const open = planned([stop("a", "10:00", null)])
    expect(dayTimes(open, route(["a"], [20, 40]))?.back).toMatchObject({ after: null, at: null })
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
    expect(dayTimes(partly, route(["a", "c"], [28, 40, 30]))?.arriving.c.minutes).toBe(40)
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
