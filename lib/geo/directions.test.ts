import { describe, it, expect } from "vitest"
import { directionsUrl } from "@/lib/geo/directions"

const place = {
  latitude: 49.4,
  longitude: 1.4,
  location: "Abbaye aux Hommes",
  postalCode: "14000",
  city: "Caen",
}

describe("directionsUrl", () => {
  it("routes to Normandy coordinates when the event has them", () => {
    expect(directionsUrl(place)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=49.4%2C1.4"
    )
  })

  it("falls back to the encoded address outside Normandy or without coordinates", () => {
    expect(directionsUrl({ ...place, latitude: 43.3, longitude: 5.4 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=Abbaye%20aux%20Hommes%2C%2014000%20Caen"
    )
    expect(directionsUrl({ ...place, latitude: null, longitude: null })).toContain(
      "destination=Abbaye%20aux%20Hommes%2C%2014000%20Caen"
    )
  })

  it("returns null without coordinates nor address", () => {
    expect(
      directionsUrl({ latitude: null, longitude: null, location: " ", postalCode: "", city: "" })
    ).toBeNull()
  })
})
