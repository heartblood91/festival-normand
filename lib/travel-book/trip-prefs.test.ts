import { describe, expect, it } from "vitest"
import { parseTripPrefs } from "@/lib/travel-book/trip-prefs"

describe("parseTripPrefs", () => {
  it("reads the answers", () => {
    expect(parseTripPrefs('{"returnToStart":false,"navApp":"waze"}')).toEqual({
      returnToStart: false,
      navApp: "waze",
    })
  })

  it("treats missing or foreign data as not answered", () => {
    expect(parseTripPrefs(null)).toBeNull()
    expect(parseTripPrefs("{")).toBeNull()
    expect(parseTripPrefs("[]")).toBeNull()
    expect(parseTripPrefs('{"returnToStart":"yes","navApp":"google"}')).toBeNull()
    expect(parseTripPrefs('{"returnToStart":true,"navApp":"bing"}')).toBeNull()
  })
})
