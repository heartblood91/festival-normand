import type {
  ExpressionSpecification,
  LayerSpecification,
  Map as MapLibreMap,
  SymbolLayerSpecification,
} from "maplibre-gl"
import { describe, expect, it } from "vitest"
import { LANDMARK_LAYER, setupMapLabels } from "./style"

const englishName: ExpressionSpecification = ["coalesce", ["get", "name_en"], ["get", "name"]]

const baseLayers = (): LayerSpecification[] => [
  { id: "background", type: "background" },
  {
    id: "highway_name_other",
    type: "symbol",
    source: "openmaptiles",
    "source-layer": "transportation_name",
    layout: { "text-field": englishName, "text-size": 10, "text-transform": "uppercase" },
  },
  {
    id: "highway_name_motorway",
    type: "symbol",
    source: "openmaptiles",
    "source-layer": "transportation_name",
    layout: { "text-field": ["to-string", ["get", "ref"]], "text-size": 10 },
  },
  {
    id: "place_town",
    type: "symbol",
    source: "openmaptiles",
    "source-layer": "place",
    layout: { "text-field": englishName, "text-size": 10 },
  },
  {
    id: "place_city_large",
    type: "symbol",
    source: "openmaptiles",
    "source-layer": "place",
    layout: { "text-field": englishName, "text-size": 14 },
  },
]

const fakeMap = () => {
  const layers = baseLayers()
  const layout: Record<string, Record<string, unknown>> = {}
  const paint: Record<string, Record<string, unknown>> = {}
  const added: { id: string; before?: string }[] = []
  const map = {
    getStyle: () => ({ layers }),
    getLayer: (id: string) => layers.find((layer) => layer.id === id),
    setLayoutProperty: (id: string, key: string, value: unknown) => {
      layout[id] = { ...layout[id], [key]: value }
    },
    setPaintProperty: (id: string, key: string, value: unknown) => {
      paint[id] = { ...paint[id], [key]: value }
    },
    addLayer: (layer: LayerSpecification, before?: string) => {
      added.push({ id: layer.id, before })
      layers.push(layer)
    },
  }
  return { map: map as unknown as MapLibreMap, layout, paint, added }
}

describe("setupMapLabels", () => {
  it("names places in the page's language before the Latin name", () => {
    const { map, layout } = fakeMap()
    setupMapLabels(map, "fr")
    expect(layout.place_town["text-field"]).toEqual([
      "coalesce",
      ["get", "name:fr"],
      ["get", "name:latin"],
      ["get", "name"],
    ])
  })

  it("keeps the road number on motorway shields", () => {
    const { map, layout } = fakeMap()
    setupMapLabels(map, "fr")
    expect(layout.highway_name_motorway?.["text-field"]).toBeUndefined()
  })

  it("grows the 10px labels and keeps the larger ones", () => {
    const { map, layout } = fakeMap()
    setupMapLabels(map, "en")
    expect(layout.place_town["text-size"]).toBe(12)
    expect(layout.place_city_large["text-size"]).toBeUndefined()
    expect(layout.highway_name_other["text-transform"]).toBe("none")
  })

  it("gives place and street names a readable color", () => {
    const { map, paint } = fakeMap()
    setupMapLabels(map, "fr")
    expect(paint.place_town["text-color"]).toBe("#b9b3a8")
    expect(paint.highway_name_other["text-color"]).toBe("#8e8a85")
  })

  it("capitalizes landmark names, often lower case in translations", () => {
    const { map } = fakeMap()
    setupMapLabels(map, "fr")
    const landmark = map.getLayer(LANDMARK_LAYER) as unknown as SymbolLayerSpecification
    expect(landmark.layout?.["text-field"]).toEqual([
      "concat",
      ["upcase", ["slice", expect.any(Array), 0, 1]],
      ["slice", expect.any(Array), 1],
    ])
  })

  it("adds the landmark names once, under the town names", () => {
    const { map, added } = fakeMap()
    setupMapLabels(map, "fr")
    setupMapLabels(map, "fr")
    expect(added).toEqual([{ id: LANDMARK_LAYER, before: "place_town" }])
  })
})
