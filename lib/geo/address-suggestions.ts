export type AddressSuggestion = {
  name: string
  postcode: string
  city: string
  latitude: number
  longitude: number
}

type AddressFeature = {
  geometry?: { coordinates?: unknown }
  properties?: { name?: string; postcode?: string; city?: string }
}

/** Reads the national address service (GeoJSON): coordinates are [longitude, latitude]. */
export const parseAddressSuggestions = (data: unknown): AddressSuggestion[] => {
  const features = (data as { features?: AddressFeature[] } | null)?.features
  if (!Array.isArray(features)) return []
  return features.flatMap(({ geometry, properties }) => {
    const [longitude, latitude] = Array.isArray(geometry?.coordinates) ? geometry.coordinates : []
    const { name, postcode, city } = properties ?? {}
    if (!name || !postcode || !city) return []
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return []
    return [{ name, postcode, city, latitude, longitude }]
  })
}
