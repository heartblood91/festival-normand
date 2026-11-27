import { describe, expect, it } from "vitest"
import { NEWS_FRESH_DAYS, isFreshNews } from "./freshness"

const now = new Date("2026-11-27T12:00:00Z")

describe("isFreshNews", () => {
  it("keeps news published within the window", () => {
    expect(isFreshNews("2026-11-01T08:00:00Z", now)).toBe(true)
    expect(isFreshNews(new Date("2026-03-03T12:00:00Z"), now)).toBe(true)
  })

  it("drops news older than the window", () => {
    expect(isFreshNews("2025-02-11T10:00:00Z", now)).toBe(false)
    expect(isFreshNews("2026-03-01T12:00:00Z", now)).toBe(false)
  })

  it("treats the last day of the window as fresh", () => {
    const edge = new Date(now.getTime() - NEWS_FRESH_DAYS * 24 * 60 * 60 * 1000)
    expect(isFreshNews(edge, now)).toBe(true)
    expect(isFreshNews(new Date(edge.getTime() - 1), now)).toBe(false)
  })

  it("never shows undated or invalid news", () => {
    expect(isFreshNews(null, now)).toBe(false)
    expect(isFreshNews(undefined, now)).toBe(false)
    expect(isFreshNews("not a date", now)).toBe(false)
  })
})
