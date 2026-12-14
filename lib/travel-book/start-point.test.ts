import { describe, it, expect } from "vitest"
import { parseStartPoint, toStartPoint } from "@/lib/travel-book/start-point"

describe("parseStartPoint", () => {
  it("reads a stored town or address", () => {
    expect(parseStartPoint('{"label":"Bayeux","latitude":49.2782,"longitude":-0.7023}')).toEqual({
      label: "Bayeux",
      latitude: 49.2782,
      longitude: -0.7023,
    })
  })

  it("reads the device position, stored without a label", () => {
    expect(parseStartPoint('{"label":null,"latitude":49.1,"longitude":0.2}')).toEqual({
      label: null,
      latitude: 49.1,
      longitude: 0.2,
    })
    expect(parseStartPoint('{"latitude":49.1,"longitude":0.2}')?.label).toBeNull()
  })

  it("treats missing, corrupted or foreign data as no start point", () => {
    for (const raw of [
      null,
      "",
      "{oops",
      "[49, 0]",
      '"Bayeux"',
      '{"label":"Bayeux"}',
      '{"label":"Bayeux","latitude":"49.2","longitude":-0.7}',
      '{"label":"Bayeux","latitude":91,"longitude":-0.7}',
      '{"label":"Bayeux","latitude":49.2,"longitude":-181}',
      '{"label":"   ","latitude":49.2,"longitude":-0.7}',
      '{"label":42,"latitude":49.2,"longitude":-0.7}',
    ]) {
      expect(parseStartPoint(raw), String(raw)).toBeNull()
    }
  })
})

describe("toStartPoint", () => {
  it("rounds to four decimals and cleans the label", () => {
    expect(
      toStartPoint(
        { latitude: 49.278234, longitude: -0.702349 },
        "  12 rue  des Cuisiniers\nBayeux "
      )
    ).toEqual({ label: "12 rue des Cuisiniers Bayeux", latitude: 49.2782, longitude: -0.7023 })
  })

  it("caps a very long label", () => {
    expect(toStartPoint({ latitude: 49, longitude: 0 }, "a".repeat(200))?.label).toHaveLength(80)
  })
})
