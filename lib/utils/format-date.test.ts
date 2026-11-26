import { describe, it, expect } from "vitest"
import {
  formatEventDate,
  formatEventDateRange,
  formatFullDate,
  formatFullDateRange,
} from "./format-date"

describe("formatEventDateRange", () => {
  it("renders a single date when no end is provided", () => {
    const out = formatEventDateRange(new Date("2026-05-29T20:00:00"), null, "fr")
    expect(out).toBe(formatEventDate(new Date("2026-05-29T20:00:00"), "fr"))
  })

  it("collapses to single date when start and end fall on the same day", () => {
    const out = formatEventDateRange(
      new Date("2026-05-29T20:00:00"),
      new Date("2026-05-29T23:00:00"),
      "fr"
    )
    expect(out).toBe(formatEventDate(new Date("2026-05-29T20:00:00"), "fr"))
  })

  it("renders a same-month range with day-only on the start side (FR)", () => {
    const out = formatEventDateRange(
      new Date("2026-05-29T20:00:00"),
      new Date("2026-05-31T22:00:00"),
      "fr"
    )
    // Expect "ven. 29 – dim. 31 mai" (locale formats may differ slightly across Node versions)
    expect(out).toMatch(/29.*–.*31 mai/)
  })

  it("renders both full dates when the range crosses months", () => {
    const out = formatEventDateRange(
      new Date("2026-05-29T20:00:00"),
      new Date("2026-06-02T22:00:00"),
      "fr"
    )
    expect(out).toMatch(/mai.*–.*juin/)
  })

  it("supports the EN locale", () => {
    const out = formatEventDateRange(
      new Date("2026-05-29T20:00:00"),
      new Date("2026-05-31T22:00:00"),
      "en"
    )
    expect(out).toMatch(/29.*–.*May 31/)
  })
})

describe("formatFullDateRange", () => {
  it("returns the single date when there is no end", () => {
    expect(formatFullDateRange("2026-05-29T10:00:00", null, "fr")).toBe(
      formatFullDate("2026-05-29T10:00:00", "fr")
    )
  })

  it("returns the single date when start and end fall on the same day", () => {
    const result = formatFullDateRange("2026-05-29T10:00:00", "2026-05-29T18:00:00", "fr")
    expect(result).toContain("29 mai 2026")
    expect(result.match(/29/g)).toHaveLength(1)
  })

  it("collapses a two-day range in French", () => {
    const result = formatFullDateRange("2026-05-29T10:00:00", "2026-05-30T10:00:00", "fr")
    expect(result.match(/29/g)).toHaveLength(1)
    expect(result.match(/30 mai 2026/g)).toHaveLength(1)
  })

  it("formats an English range", () => {
    const result = formatFullDateRange("2026-05-29T10:00:00", "2026-05-30T10:00:00", "en")
    expect(result).toContain("Friday, May 29")
    expect(result).toContain("Saturday, May 30, 2026")
  })
})
