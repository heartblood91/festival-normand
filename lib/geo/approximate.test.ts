import { describe, expect, it } from "vitest"
import { approximateCoordinate, formatApproximateCoordinate } from "./approximate"

describe("approximateCoordinate", () => {
  it("rounds to two decimals", () => {
    expect(approximateCoordinate(49.2782)).toBe(49.28)
    expect(approximateCoordinate(-0.7023)).toBe(-0.7)
    expect(approximateCoordinate(49.18499)).toBe(49.18)
  })

  it("never gives a negative zero", () => {
    expect(Object.is(approximateCoordinate(-0.001), 0)).toBe(true)
  })
})

describe("formatApproximateCoordinate", () => {
  it("writes two decimals for the URL", () => {
    expect(formatApproximateCoordinate(49.2782)).toBe("49.28")
    expect(formatApproximateCoordinate(-0.7023)).toBe("-0.70")
    expect(formatApproximateCoordinate(-0.001)).toBe("0.00")
  })
})
