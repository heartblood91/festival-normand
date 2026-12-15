import type {
  ExpressionSpecification,
  LayerSpecification,
  Map as MapLibreMap,
  SymbolLayerSpecification,
} from "maplibre-gl"

/**
 * OpenFreeMap serves free vector tiles with no key, cookie or visitor id, so the
 * maps show at once without a consent step. Its glyphs only offer Noto Sans.
 */
export const MAP_STYLE = "https://tiles.openfreemap.org/styles/dark"
export const MAP_FONT_BOLD = ["Noto Sans Bold"]

const BASE_SOURCE = "openmaptiles"
const MOTORWAY_LAYER = "highway_name_motorway"
export const LANDMARK_LAYER = "poi_landmark"

// The order sets which name wins when two landmarks overlap.
const LANDMARK_CLASSES = ["place_of_worship", "castle", "museum", "monument", "attraction"]

// OpenFreeMap's dark style greys (#656565, #504e4e) read at about 3:1 and 2.4:1 on its
// near-black background; these keep the same hierarchy above 5:1.
const LABEL_COLORS: Record<string, string> = {
  place: "#b9b3a8",
  highway: "#8e8a85",
  water: "#8796ab",
}
const LANDMARK_COLOR = "#d9c48f"
const HALO = { "text-halo-color": "rgba(0, 0, 0, 0.85)", "text-halo-width": 1.2 }

const labelColor = (layerId: string) =>
  LABEL_COLORS[Object.keys(LABEL_COLORS).find((prefix) => layerId.startsWith(prefix)) ?? ""]

const labelName = (locale: string): ExpressionSpecification => [
  "coalesce",
  ["get", `name:${locale}`],
  ["get", "name:latin"],
  ["get", "name"],
]

// OpenStreetMap often writes translated names in lower case (« cathédrale Notre-Dame »).
const capitalized = (name: ExpressionSpecification): ExpressionSpecification => [
  "concat",
  ["upcase", ["slice", name, 0, 1]],
  ["slice", name, 1],
]

const landmarkLayer = (name: ExpressionSpecification): SymbolLayerSpecification => ({
  id: LANDMARK_LAYER,
  type: "symbol",
  source: BASE_SOURCE,
  "source-layer": "poi",
  minzoom: 15,
  filter: ["all", ["in", ["get", "class"], ["literal", LANDMARK_CLASSES]], ["has", "name"]],
  layout: {
    "text-field": capitalized(name),
    "text-font": ["Noto Sans Italic"],
    "text-size": 12,
    "text-max-width": 8,
    "text-padding": 4,
    "symbol-sort-key": ["index-of", ["get", "class"], ["literal", LANDMARK_CLASSES]],
  },
  paint: { "text-color": LANDMARK_COLOR, ...HALO },
})

const isBaseLabel = (layer: LayerSpecification): layer is SymbolLayerSpecification =>
  layer.type === "symbol" && layer.source === BASE_SOURCE && !!layer.layout?.["text-field"]

/**
 * The base style favours English names (« Normandy », « St Helier »), draws 10px grey
 * labels that are hard to read, and names no landmark. Labels switch to the page's
 * language when the tiles have it, grow to 12px, get a readable color, and churches,
 * castles, museums and monuments get named from street level. Motorway shields keep
 * their road number.
 */
export const setupMapLabels = (map: MapLibreMap, locale: string) => {
  const name = labelName(locale)
  const labels = map.getStyle().layers.filter(isBaseLabel)
  for (const layer of labels) {
    if (layer.id !== MOTORWAY_LAYER) map.setLayoutProperty(layer.id, "text-field", name)
    if (layer.id.startsWith("highway_name_other")) {
      map.setLayoutProperty(layer.id, "text-transform", "none")
      map.setLayoutProperty(layer.id, "text-size", [
        "interpolate",
        ["linear"],
        ["zoom"],
        13,
        11,
        16,
        13,
      ])
    } else if (layer.layout?.["text-size"] === 10) {
      map.setLayoutProperty(layer.id, "text-size", 12)
    }
    const color = labelColor(layer.id)
    if (!color) continue
    map.setPaintProperty(layer.id, "text-color", color)
    map.setPaintProperty(layer.id, "text-halo-color", HALO["text-halo-color"])
    map.setPaintProperty(layer.id, "text-halo-width", HALO["text-halo-width"])
  }
  if (map.getLayer(LANDMARK_LAYER)) return
  // Below the town names, above the street names.
  map.addLayer(landmarkLayer(name), labels.find((layer) => layer.id.startsWith("place"))?.id)
}
