import type { Prisma } from "@prisma/client"
import { uploadImageFromUrl } from "@/lib/storage"

// Not "use server": the sync and the guarded Tourinsoft decisions call these.

type FeedPhoto = { url: string; credit: string | null; title: string | null; order?: number }

export type PersistedPhoto = {
  url: string
  sourceUrl: string
  credit: string | null
  title: string | null
  order: number
}

/**
 * Downloads feed photos onto our own storage. A failed photo is skipped, not
 * fatal: the event keeps whatever photos succeeded.
 */
export const persistPhotos = async (photos: FeedPhoto[]): Promise<PersistedPhoto[]> => {
  const settled = await Promise.all(
    photos.map(async (photo, index): Promise<PersistedPhoto | null> => {
      try {
        const url = await uploadImageFromUrl(photo.url, "cover")
        return {
          url,
          sourceUrl: photo.url,
          credit: photo.credit,
          title: photo.title,
          order: photo.order ?? index + 1,
        }
      } catch (error) {
        console.error(`Tourinsoft photo download failed (${photo.url}):`, error)
        return null
      }
    })
  )
  return settled
    .filter((photo): photo is PersistedPhoto => photo !== null)
    .sort((a, b) => a.order - b.order)
}

/**
 * Event data replacing the photos. The cover follows the first photo unless an
 * editor chose their own image (one that is not among the current photos). A new
 * cover drops the alt text written for the old one.
 */
export const replacePhotosData = (
  persisted: PersistedPhoto[],
  current: { coverImage: string | null; photos: { url: string }[] }
): Prisma.EventUncheckedUpdateInput => {
  const ownCover =
    current.coverImage !== null && !current.photos.some((photo) => photo.url === current.coverImage)
  const cover = ownCover ? current.coverImage : (persisted[0]?.url ?? null)
  return {
    photos: { deleteMany: {}, create: persisted },
    ...(cover === current.coverImage
      ? {}
      : { coverImage: cover, coverImageAltFr: null, coverImageAltEn: null }),
  }
}
