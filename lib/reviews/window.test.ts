import { describe, expect, it } from "vitest"
import { reviewWindow } from "./window"

const start = new Date("2027-05-21T00:00:00Z")
const end = new Date("2027-05-23T00:00:00Z")

describe("reviewWindow", () => {
  it("is upcoming before the first day", () => {
    expect(reviewWindow(start, end, new Date("2027-05-20T23:59:59Z")).state).toBe("upcoming")
  })

  it("opens on the first day", () => {
    expect(reviewWindow(start, end, start).state).toBe("open")
  })

  it("stays open through the 30th day after the last day", () => {
    expect(reviewWindow(start, end, new Date("2027-06-22T23:59:59Z")).state).toBe("open")
    expect(reviewWindow(start, end, new Date("2027-06-23T00:00:00Z")).state).toBe("closed")
  })

  it("counts from the start day when there is no end date", () => {
    const { closesAt } = reviewWindow(start, null, start)
    expect(closesAt.toISOString()).toBe("2027-06-21T00:00:00.000Z")
  })
})
