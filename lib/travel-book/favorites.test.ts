import { describe, it, expect } from "vitest"
import {
  MAX_STOPS,
  MAX_STOPS_PER_DAY,
  groupTravelBook,
  mergeStops,
  normalizeEventIds,
  parseFavorites,
  parseStopDays,
  stopDay,
  toggleStop,
} from "@/lib/travel-book/favorites"

const manyIds = (count: number, prefix = "e") =>
  Array.from({ length: count }, (_, i) => `${prefix}${i}`)

describe("parseFavorites", () => {
  it("reads a stored JSON list and drops anything that is not an event id", () => {
    expect(parseFavorites('["a1", "b2", "a1", 3, "bad id", ""]')).toEqual(["a1", "b2"])
  })

  it("returns an empty list for missing or corrupted storage", () => {
    expect(parseFavorites(null)).toEqual([])
    expect(parseFavorites("{not json")).toEqual([])
    expect(parseFavorites('{"a": 1}')).toEqual([])
  })
})

describe("parseStopDays", () => {
  it("keeps valid id → day pairs only", () => {
    expect(parseStopDays('{"a": "2027-05-22", "b": "tomorrow", "bad id": "2027-05-22"}')).toEqual({
      a: "2027-05-22",
    })
    expect(parseStopDays("[1]")).toEqual({})
    expect(parseStopDays("{oops")).toEqual({})
  })
})

describe("stopDay", () => {
  it("uses the festival day in Paris time", () => {
    expect(stopDay("2027-05-21T22:30:00.000Z")).toBe("2027-05-22")
    expect(stopDay(null)).toBeNull()
  })
})

describe("toggleStop", () => {
  it("adds at the end with its day and removes", () => {
    expect(toggleStop(["a"], {}, "b", "2027-05-22")).toEqual({
      ids: ["a", "b"],
      days: { b: "2027-05-22" },
      outcome: "added",
    })
    expect(toggleStop(["a", "b"], {}, "a", null)).toMatchObject({ ids: ["b"], outcome: "removed" })
  })

  it("refuses a new stop when the parcours is full, and still removes", () => {
    const full = manyIds(MAX_STOPS)
    expect(toggleStop(full, {}, "new", null)).toEqual({ ids: full, days: {}, outcome: "full" })
    expect(toggleStop(full, {}, "e0", null).ids).toHaveLength(MAX_STOPS - 1)
  })

  it("refuses an eleventh stop on the same day but accepts another day", () => {
    const ids = manyIds(MAX_STOPS_PER_DAY)
    const days = Object.fromEntries(ids.map((id) => [id, "2027-05-22"]))
    expect(toggleStop(ids, days, "new", "2027-05-22").outcome).toBe("dayFull")
    expect(toggleStop(ids, days, "new", "2027-05-23").outcome).toBe("added")
    // A stop without a date does not count against any day.
    expect(toggleStop(ids, days, "new", null).outcome).toBe("added")
  })

  it("ignores the days of stops that were removed", () => {
    const days = Object.fromEntries(manyIds(MAX_STOPS_PER_DAY).map((id) => [id, "2027-05-22"]))
    expect(toggleStop(["e0"], days, "new", "2027-05-22").outcome).toBe("added")
  })
})

describe("mergeStops", () => {
  it("keeps the current order, appends new stops and counts duplicates", () => {
    const result = mergeStops(["a"], {}, [
      { id: "b", day: "2027-05-22" },
      { id: "a", day: null },
      { id: "b", day: "2027-05-22" },
      { id: "bad id", day: null },
    ])
    expect(result).toEqual({
      ids: ["a", "b"],
      days: { b: "2027-05-22" },
      added: 1,
      already: 1,
      skipped: 0,
      skippedDay: 0,
    })
  })

  it("never goes past the limits", () => {
    const current = manyIds(MAX_STOPS - 1)
    const result = mergeStops(current, {}, [
      { id: "x", day: null },
      { id: "y", day: null },
    ])
    expect(result).toMatchObject({ added: 1, skipped: 1 })
    expect(result.ids).toHaveLength(MAX_STOPS)

    const sameDay = manyIds(MAX_STOPS_PER_DAY + 2, "d").map((id) => ({ id, day: "2027-05-22" }))
    expect(mergeStops([], {}, sameDay)).toMatchObject({
      added: MAX_STOPS_PER_DAY,
      skippedDay: 2,
    })
  })
})

describe("normalizeEventIds", () => {
  it("dedupes, validates and sorts ids", () => {
    expect(normalizeEventIds(["b", "a", "b", "x y"])).toEqual(["a", "b"])
  })
})

describe("groupTravelBook", () => {
  const events = [
    { id: "1", city: "Rouen", dateStart: "2027-05-22T18:00:00.000Z", timeStart: "21:00" },
    { id: "2", city: "Caen", dateStart: "2027-05-21T18:00:00.000Z", timeStart: "22:00" },
    { id: "3", city: "Bayeux", dateStart: "2027-05-21T18:00:00.000Z", timeStart: "20:30" },
    { id: "4", city: null, dateStart: null, timeStart: null },
  ]

  it("groups by day in date order, then by start time", () => {
    const groups = groupTravelBook(events, "date", "fr")
    expect(groups.map((g) => g.events.map((e) => e.id))).toEqual([["3", "2"], ["1"], ["4"]])
    expect(groups[0].label).toMatch(/vendredi 21 mai/i)
    expect(groups.at(-1)?.label).toBeNull()
  })

  it("groups by commune alphabetically", () => {
    const groups = groupTravelBook(events, "place", "fr")
    expect(groups.map((g) => g.label)).toEqual(["Bayeux", "Caen", "Rouen", null])
  })
})
