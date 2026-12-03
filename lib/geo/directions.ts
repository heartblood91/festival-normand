import { isInNormandyBounds } from "@/lib/geo/normandy"

type Destination = {
  latitude: number | null
  longitude: number | null
  location: string
  postalCode: string
  city: string
}

const DIRECTIONS_URL = "https://www.google.com/maps/dir/?api=1&destination="

/** Opens the visitor's maps app on a route to the venue; coordinates beat a free-text address. */
export const directionsUrl = (place: Destination): string | null => {
  const destination = isInNormandyBounds(place)
    ? `${place.latitude},${place.longitude}`
    : [place.location, `${place.postalCode} ${place.city}`]
        .map((part) => part.trim())
        .filter(Boolean)
        .join(", ")
  return destination ? DIRECTIONS_URL + encodeURIComponent(destination) : null
}
