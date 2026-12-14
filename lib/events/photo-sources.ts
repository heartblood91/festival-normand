import { DEFAULT_EVENT_IMAGE } from "@/lib/events/default-image"

export type PhotoSource = {
  url: string
  credit?: string | null
  title?: string | null
  alt?: string | null
  /** "fr" when an English page shows the French alt (no translation yet). */
  altLang?: "fr"
}

type EventPhotos = {
  coverImage: string | null
  images: string[]
  photos: {
    url: string
    credit: string | null
    title: string | null
    alt: string | null
    altLang?: "fr"
  }[]
}

/**
 * Photos shown on the event page, hero first. Tourinsoft keeps the cover on its first
 * photo, so a different cover is an editor's choice (a rotated photo, a logo): it
 * replaces that first photo, and is not repeated when it is another Tourinsoft photo.
 * Events without relational photos (legacy, seed) use the cover and their images.
 */
export const eventPhotoSources = (event: EventPhotos): PhotoSource[] => {
  const { coverImage, photos } = event
  if (photos.length === 0) {
    return [{ url: coverImage ?? DEFAULT_EVENT_IMAGE }, ...event.images.map((url) => ({ url }))]
  }
  if (!coverImage || photos[0].url === coverImage) return photos
  const chosen = photos.find((photo) => photo.url === coverImage) ?? { url: coverImage }
  return [chosen, ...photos.slice(1).filter((photo) => photo.url !== coverImage)]
}
