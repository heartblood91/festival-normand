import { describe, it, expect } from "vitest"
import {
  legBetween,
  orderDayStops,
  planTravelBook,
  startMinutes,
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

describe("legBetween", () => {
  const timed = (place: Place, timeStart: string, timeEnd: string | null = null) => ({
    ...stop(place, timeStart, place),
    timeEnd,
  })

  it("says nothing when even a fast drive fits, or when a time is missing", () => {
    // Caen to Falaise: 34 km as the crow flies, 26 min at 80 km/h.
    expect(legBetween(timed("caen", "20:00"), timed("falaise", "21:00"))).toBeNull()
    expect(legBetween(timed("caen", "20:00", "20:30"), timed("falaise", "21:00"))).toBeNull()
    expect(legBetween(stop("caen", null, "caen"), timed("falaise", "20:05"))).toBeNull()
    expect(legBetween(stop("caen", "20:00", null), timed("falaise", "20:05"))).toBeNull()
  })

  it("flags a gap too short from the end of the previous stop", () => {
    expect(legBetween(timed("caen", "19:30", "20:45"), timed("falaise", "21:00"))).toEqual({
      samePlace: false,
      tight: { km: 34, fromTime: "20:45", fromEnds: true, toTime: "21:00" },
    })
  })

  it("counts from the start when the previous stop has no end, ends later or past midnight", () => {
    const tight = { km: 34, fromTime: "20:50", fromEnds: false, toTime: "21:00" }
    expect(legBetween(timed("caen", "20:50"), timed("falaise", "21:00"))?.tight).toEqual(tight)
    expect(legBetween(timed("caen", "20:50", "23:00"), timed("falaise", "21:00"))?.tight).toEqual(
      tight
    )
    expect(legBetween(timed("caen", "20:50", "01:00"), timed("falaise", "21:00"))?.tight).toEqual(
      tight
    )
  })

  it("recognises two stops at the same venue, whatever their times", () => {
    expect(legBetween(timed("bayeux", "20:00"), timed("bessin", "20:00"))).toEqual({
      samePlace: true,
      tight: null,
    })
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

  it("numbers each day from 1 and starts the day routes at the start point", () => {
    const plan = planTravelBook(groupTravelBook(events, "date", "fr"), PLACES.bayeux)
    expect(
      plan.map((day) => day.stops.map(({ event: item, number }) => `${number}:${item.id}`))
    ).toEqual([["1:caen", "2:falaise"], ["1:pirou", "2:bessin"], ["1:undated"]])
    const [friday, saturday, undated] = plan
    // One hour is enough for Caen to Falaise; four hours for Pirou to Bayeux.
    expect(friday.stops.map((item) => item.leg)).toEqual([null, null])
    expect(saturday.stops.map((item) => item.leg)).toEqual([null, null])
    expect(friday.route?.href).toContain("origin=49.2782%2C-0.7023")
    expect(undated).toMatchObject({ label: null, route: null })
    expect(undated.stops[0].leg).toBeNull()
  })

  it("warns between two far stops starting together", () => {
    const plan = planTravelBook(
      groupTravelBook(
        [
          event("bec", "2027-05-22", "14:00", "bec"),
          event("pirou", "2027-05-22", "14:00", "pirou"),
        ],
        "date",
        "fr"
      ),
      null
    )
    expect(plan[0].stops[1].leg?.tight).toMatchObject({ fromTime: "14:00", toTime: "14:00" })
  })

  it("has no first leg, and no leg after a stop without a position", () => {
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
