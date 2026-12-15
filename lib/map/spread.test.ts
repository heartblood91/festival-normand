import { describe, expect, it } from "vitest"
import { popupOffsets, spreadOffsets } from "./spread"

describe("spreadOffsets", () => {
  it("leaves pins that do not touch where they are", () => {
    expect(
      spreadOffsets([
        { x: 0, y: 0, width: 28 },
        { x: 100, y: 0, width: 28 },
      ])
    ).toEqual([
      [0, 0],
      [0, 0],
    ])
  })

  it("lays two touching pins side by side around their centre, in input order", () => {
    // Stop 2 drawn 6 px to the right of stop 1: stop 1 goes left, stop 2 right, 4 px apart.
    expect(
      spreadOffsets([
        { x: 100, y: 50, width: 28 },
        { x: 106, y: 54, width: 28 },
      ])
    ).toEqual([
      [-13, 2],
      [13, -2],
    ])
  })

  it("puts a pin first in the row even when it sits on the right", () => {
    const [first, second] = spreadOffsets([
      { x: 110, y: 0, width: 24 },
      { x: 100, y: 0, width: 24 },
    ])
    expect(110 + first[0]).toBeLessThan(100 + second[0])
  })

  it("chains pins that touch through a neighbour, and keeps the row clear of overlaps", () => {
    const pins = [
      { x: 0, y: 0, width: 20 },
      { x: 20, y: 0, width: 28 },
      { x: 44, y: 0, width: 28 },
      { x: 300, y: 300, width: 28 },
    ]
    const offsets = spreadOffsets(pins)
    const placed = pins.map((pin, index) => ({
      x: pin.x + offsets[index][0],
      y: pin.y + offsets[index][1],
      width: pin.width,
    }))
    expect(placed[0].y).toBe(placed[1].y)
    expect(placed[1].y).toBe(placed[2].y)
    expect(placed[1].x - placed[0].x).toBeCloseTo((20 + 28) / 2 + 4)
    expect(placed[2].x - placed[1].x).toBeCloseTo(28 + 4)
    expect(offsets[3]).toEqual([0, 0])
  })
})

describe("popupOffsets", () => {
  it("follows the pin and keeps the popup at the given distance from it", () => {
    const offsets = popupOffsets(20, [10, -4])
    expect(offsets.center).toEqual([10, -4])
    expect(offsets.bottom).toEqual([10, -24])
    expect(offsets.top).toEqual([10, 16])
    expect(offsets.left).toEqual([30, -4])
    expect(offsets.right).toEqual([-10, -4])
    expect(offsets["bottom-right"][0]).toBeCloseTo(10 - 20 / Math.SQRT2)
    expect(offsets["bottom-right"][1]).toBeCloseTo(-4 - 20 / Math.SQRT2)
  })
})
