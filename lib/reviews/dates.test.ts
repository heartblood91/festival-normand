import { describe, it, expect } from "vitest"
import { parisDayRange } from "./dates"

describe("parisDayRange", () => {
  it("covers whole Paris days, summer and winter", () => {
    expect(parisDayRange("2026-07-01", "2026-07-02")).toEqual({
      gte: new Date("2026-06-30T22:00:00Z"),
      lt: new Date("2026-07-02T22:00:00Z"),
    })
    expect(parisDayRange("2026-12-01")).toEqual({ gte: new Date("2026-11-30T23:00:00Z") })
  })

  it("ignores malformed days", () => {
    expect(parisDayRange("hier", "2026-13-45")).toBeNull()
    expect(parisDayRange()).toBeNull()
  })
})
