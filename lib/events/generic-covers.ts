import { DEFAULT_EVENT_IMAGE } from "@/lib/events/default-image"
import type { PhotoSource } from "@/lib/events/photo-sources"

/** A cover shared by events in this many towns cannot show any one place: it is a festival visual. */
export const GENERIC_COVER_MIN_CITIES = 3

type CoverCity = { coverImage: string | null; city: string }

/**
 * Covers that show the festival rather than the place: the default visual, and any
 * cover reused across several towns (the festival poster an organiser picked).
 */
export const genericCoverUrls = (rows: CoverCity[]): string[] => {
  const cities = new Map<string, Set<string>>()
  for (const { coverImage, city } of rows) {
    if (!coverImage) continue
    const towns = cities.get(coverImage) ?? new Set<string>()
    towns.add(city.trim().toLocaleLowerCase("fr"))
    cities.set(coverImage, towns)
  }
  const shared = [...cities]
    .filter(([, towns]) => towns.size >= GENERIC_COVER_MIN_CITIES)
    .map(([url]) => url)
  return [DEFAULT_EVENT_IMAGE, ...shared.filter((url) => url !== DEFAULT_EVENT_IMAGE)]
}

export type EventVisuals = {
  /** Photos of the place, hero first. */
  photos: PhotoSource[]
  /** Festival visual shown small when the event has no photo of its own. */
  illustration: PhotoSource | null
}

/**
 * Splits the event photos from festival visuals: a poster never stands for the place,
 * never joins the gallery, and is only shown, uncropped, when nothing else exists.
 */
export const splitEventVisuals = (sources: PhotoSource[], generic: string[]): EventVisuals => {
  const isGeneric = (photo: PhotoSource) => generic.includes(photo.url)
  const photos = sources.filter((photo) => !isGeneric(photo))
  return {
    photos,
    illustration: photos.length === 0 ? (sources.find(isGeneric) ?? null) : null,
  }
}
