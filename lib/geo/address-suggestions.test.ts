import { describe, expect, it } from "vitest"
import { parseAddressSuggestions } from "./address-suggestions"

const feature = {
  type: "Feature",
  geometry: { type: "Point", coordinates: [-0.201729, 48.893274] },
  properties: { name: "Rue de la Porte du Château", postcode: "14700", city: "Falaise", x: 465306 },
}

describe("parseAddressSuggestions", () => {
  it("takes the coordinates from the geometry, longitude first", () => {
    expect(parseAddressSuggestions({ features: [feature] })).toEqual([
      {
        name: "Rue de la Porte du Château",
        postcode: "14700",
        city: "Falaise",
        latitude: 48.893274,
        longitude: -0.201729,
      },
    ])
  })

  it("drops an address without usable coordinates or city", () => {
    const { geometry, properties } = feature
    expect(
      parseAddressSuggestions({
        features: [
          { properties },
          { geometry: { coordinates: [] }, properties },
          { geometry, properties: { ...properties, city: undefined } },
        ],
      })
    ).toEqual([])
  })

  it.each([null, undefined, {}, { features: "no" }])(
    "survives an unexpected answer: %s",
    (data) => {
      expect(parseAddressSuggestions(data)).toEqual([])
    }
  )
})
