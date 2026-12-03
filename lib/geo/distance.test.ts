import { describe, it, expect } from "vitest"
import { distanceKm } from "@/lib/geo/distance"

describe("distanceKm", () => {
  it("measures Caen to Bayeux at about 27 km", () => {
    const km = distanceKm(
      { latitude: 49.1829, longitude: -0.3707 },
      { latitude: 49.2765, longitude: -0.7046 }
    )
    expect(km).toBeGreaterThan(25)
    expect(km).toBeLessThan(28)
  })
})
