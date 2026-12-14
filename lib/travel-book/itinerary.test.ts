import { describe, it, expect } from "vitest"
import {
  estimateTravel,
  orderDayStops,
  planTravelBook,
  startMinutes,
  sumEstimates,
} from "@/lib/travel-book/itinerary"
import { groupTravelBook } from "@/lib/travel-book/favorites"

const PLACES = {
  bayeux: { latitude: 49.2782, longitude: -0.7023 },
  caen: { latitude: 49.1811, longitude: -0.3726 },
  falaise: { latitude: 48.8955, longitude: -0.1967 },
  argentan: { latitude: 48.7445, longitude: -0.0201 },
  pirou: { latitude: 49.1636, longitude: -1.5631 },
  bec: { latitude: 49.2311, longitude: 0.7236 },
  bessin: { latitude: 49.2764, longitude: -0.7024 },
} as const

type Place = keyof typeof PLACES

const stop = (id: string, timeStart: string | null, place: Place | null) => ({
  id,
  timeStart,
  latitude: place ? PLACES[place].latitude : null,
  longitude: place ? PLACES[place].longitude : null,
})

const ids = (stops: { id: string }[]) => stops.map((item) => item.id)

describe("startMinutes", () => {
  it("reads HH:MM and HH:MM:SS, ignores anything else", () => {
    expect(startMinutes("09:30")).toBe(570)
    expect(startMinutes("21:00:00")).toBe(1260)
    expect(startMinutes("9h30")).toBeNull()
    expect(startMinutes("25:00")).toBeNull()
    expect(startMinutes(null)).toBeNull()
  })
})

describe("orderDayStops", () => {
  it("keeps fixed times in chronological order, even when a later stop is next door", () => {
    const stops = [stop("bessin", "18:00", "bessin"), stop("pirou", "14:00", "pirou")]
    expect(ids(orderDayStops(stops, PLACES.bayeux))).toEqual(["pirou", "bessin"])
  })

  it("breaks a time tie by proximity to the start point, then to the previous stop", () => {
    const stops = [
      stop("bec", "14:00", "bec"),
      stop("pirou", "14:00", "pirou"),
      stop("bessin", "18:00", "bessin"),
    ]
    expect(ids(orderDayStops(stops, PLACES.bayeux))).toEqual(["pirou", "bec", "bessin"])

    const evening = [
      stop("argentan", "21:00", "argentan"),
      stop("falaise", "21:00", "falaise"),
      stop("caen", "20:00", "caen"),
    ]
    expect(ids(orderDayStops(evening, null))).toEqual(["caen", "falaise", "argentan"])
  })

  it("places untimed stops by nearest neighbour from the start point", () => {
    const stops = [
      stop("argentan", null, "argentan"),
      stop("caen", null, "caen"),
      stop("falaise", null, "falaise"),
    ]
    expect(ids(orderDayStops(stops, PLACES.bayeux))).toEqual(["caen", "falaise", "argentan"])
  })

  it("slips an untimed stop in before a timed one when it is closer", () => {
    const stops = [stop("argentan", "21:00", "argentan"), stop("caen", null, "caen")]
    expect(ids(orderDayStops(stops, PLACES.bayeux))).toEqual(["caen", "argentan"])
  })

  it("without a start point, starts where the whole route is shortest", () => {
    const stops = [
      stop("pirou", "14:00", "pirou"),
      stop("bec", "14:00", "bec"),
      stop("bessin", "18:00", "bessin"),
    ]
    // Bec → Pirou → Bayeux (229 km) beats Pirou → Bec → Bayeux (270 km).
    expect(ids(orderDayStops(stops, null))).toEqual(["bec", "pirou", "bessin"])
  })

  it("keeps the input order on a perfect tie", () => {
    const stops = [stop("a", null, "caen"), stop("b", null, "caen")]
    expect(ids(orderDayStops(stops, null))).toEqual(["a", "b"])
    expect(ids(orderDayStops(stops, PLACES.bayeux))).toEqual(["a", "b"])
  })

  it("keeps a timed stop without a position in its time slot and ends with unplaceable ones", () => {
    const stops = [
      stop("nowhere", null, null),
      stop("late", "21:00", "argentan"),
      stop("noon", "12:00", null),
      stop("caen", null, "caen"),
    ]
    expect(ids(orderDayStops(stops, PLACES.bayeux))).toEqual(["noon", "caen", "late", "nowhere"])
  })

  it("treats coordinates outside Normandy as unknown", () => {
    const stops = [
      { ...stop("zero", null, null), latitude: 0, longitude: 0 },
      stop("caen", null, "caen"),
    ]
    expect(ids(orderDayStops(stops, PLACES.bayeux))).toEqual(["caen", "zero"])
  })

  it("returns an empty day as is", () => {
    expect(orderDayStops([], PLACES.bayeux)).toEqual([])
  })
})

describe("estimateTravel", () => {
  it("drives the straight line × 1.3 at 50 km/h, in 5-minute steps and whole km", () => {
    // 26.3 km as the crow flies.
    expect(estimateTravel(PLACES.bayeux, PLACES.caen)).toEqual({
      km: 34,
      minutes: 40,
      samePlace: false,
    })
    expect(estimateTravel(PLACES.bayeux, PLACES.pirou)).toEqual({
      km: 83,
      minutes: 100,
      samePlace: false,
    })
  })

  it("never shows less than 5 minutes and 1 km for a short drive", () => {
    const nearby = { latitude: PLACES.caen.latitude + 0.005, longitude: PLACES.caen.longitude }
    expect(estimateTravel(PLACES.caen, nearby)).toEqual({ km: 1, minutes: 5, samePlace: false })
  })

  it("recognises two stops at the same venue", () => {
    expect(estimateTravel(PLACES.bayeux, PLACES.bessin)).toEqual({
      km: 0,
      minutes: 0,
      samePlace: true,
    })
  })
})

describe("sumEstimates", () => {
  it("adds the legs as displayed", () => {
    expect(
      sumEstimates([
        { km: 34, minutes: 40, samePlace: false },
        { km: 0, minutes: 0, samePlace: true },
        { km: 45, minutes: 55, samePlace: false },
      ])
    ).toEqual({ km: 79, minutes: 95, samePlace: false })
    expect(sumEstimates([])).toBeNull()
  })
})

describe("planTravelBook", () => {
  const event = (id: string, date: string | null, time: string | null, place: Place | null) => ({
    ...stop(id, time, place),
    city: null,
    dateStart: date ? `${date}T${time ?? "00:00"}:00.000Z` : null,
  })
  const events = [
    event("falaise", "2027-05-21", "21:00", "falaise"),
    event("caen", "2027-05-21", "20:00", "caen"),
    event("bessin", "2027-05-22", "18:00", "bessin"),
    event("pirou", "2027-05-22", "14:00", "pirou"),
    event("undated", null, null, null),
  ]

  it("numbers each day from 1 and estimates the legs from the start point", () => {
    const plan = planTravelBook(groupTravelBook(events, "date", "fr"), PLACES.bayeux)
    expect(
      plan.map((day) => day.stops.map(({ event: item, number }) => `${number}:${item.id}`))
    ).toEqual([["1:caen", "2:falaise"], ["1:pirou", "2:bessin"], ["1:undated"]])
    const [friday, saturday, undated] = plan
    expect(friday.stops.map((item) => item.leg?.minutes)).toEqual([40, 55])
    expect(friday.total).toEqual({ km: 79, minutes: 95, samePlace: false })
    expect(saturday.stops[1].leg).toEqual({ km: 83, minutes: 100, samePlace: false })
    expect(friday.route?.href).toContain("origin=49.2782%2C-0.7023")
    expect(undated).toMatchObject({ label: null, total: null, route: null })
    expect(undated.stops[0].leg).toBeNull()
  })

  it("has no first leg without a start point, and no leg after a stop without a position", () => {
    const plan = planTravelBook(
      groupTravelBook(
        [
          event("caen", "2027-05-21", "20:00", "caen"),
          event("unknown", "2027-05-21", "20:30", null),
          event("falaise", "2027-05-21", "21:00", "falaise"),
        ],
        "date",
        "fr"
      ),
      null
    )
    expect(plan[0].stops.map((item) => item.leg)).toEqual([null, null, null])
    expect(plan[0].route?.href).not.toContain("origin=")
    expect(plan[0].route?.stops).toBe(2)
  })
})
