/**
 * Town, postcode or address search for visitors whose device cannot give a position.
 * The IGN Géoplateforme serves the national address base (BAN) with CORS, no key and no cookie.
 */
export const PLACE_SEARCH_URL = "https://data.geopf.fr/geocodage/search"
export const PLACE_QUERY_MIN_LENGTH = 3
export const PLACE_RESULTS_LIMIT = 5
const PLACE_LABEL_MAX_LENGTH = 80

// Results are biased towards Normandy so local towns beat their homonyms elsewhere.
const NORMANDY_BIAS = { lat: "49.1", lon: "0.0" }

export type Place = {
  label: string
  /** Postcode and department, to tell homonyms apart. */
  detail: string
  latitude: number
  longitude: number
}

type GeoFeature = {
  geometry?: { coordinates?: unknown }
  properties?: {
    label?: unknown
    postcode?: unknown
    context?: unknown
    type?: unknown
  }
}

export const placeSearchUrl = (query: string) => {
  const params = new URLSearchParams({
    q: query.trim(),
    limit: String(PLACE_RESULTS_LIMIT),
    ...NORMANDY_BIAS,
  })
  return `${PLACE_SEARCH_URL}?${params}`
}

const isCoordinate = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value)

const describe = (properties: NonNullable<GeoFeature["properties"]>) => {
  const postcode = typeof properties.postcode === "string" ? properties.postcode : ""
  // context reads "14, Calvados, Normandie": keep the department name.
  const context = typeof properties.context === "string" ? properties.context.split(", ") : []
  const department = context[1] ?? context[0] ?? ""
  // A municipality label is the bare town name: add its postcode. Addresses already carry it.
  const parts = properties.type === "municipality" ? [postcode, department] : [department]
  return parts.filter(Boolean).join(" · ")
}

export const parsePlaces = (data: unknown): Place[] => {
  const features = (data as { features?: unknown })?.features
  if (!Array.isArray(features)) return []
  return features.flatMap((feature: GeoFeature) => {
    const [longitude, latitude] = Array.isArray(feature.geometry?.coordinates)
      ? (feature.geometry.coordinates as unknown[])
      : []
    const properties = feature.properties ?? {}
    if (!isCoordinate(latitude) || !isCoordinate(longitude)) return []
    if (typeof properties.label !== "string" || !properties.label.trim()) return []
    return [{ label: properties.label.trim(), detail: describe(properties), latitude, longitude }]
  })
}

export type PlaceSearchResult = { ok: true; places: Place[] } | { ok: false }

export const searchPlaces = async (
  query: string,
  signal?: AbortSignal
): Promise<PlaceSearchResult> => {
  if (query.trim().length < PLACE_QUERY_MIN_LENGTH) return { ok: true, places: [] }
  try {
    const response = await fetch(placeSearchUrl(query), { signal })
    if (!response.ok) return { ok: false }
    return { ok: true, places: parsePlaces(await response.json()) }
  } catch {
    return { ok: false }
  }
}

/** A place name read back from a URL: trimmed and capped, never trusted as markup. */
export const cleanPlaceLabel = (value: string | null | undefined) =>
  (value ?? "").replace(/\s+/g, " ").trim().slice(0, PLACE_LABEL_MAX_LENGTH)
