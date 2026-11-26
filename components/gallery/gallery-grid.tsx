"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { Lightbox } from "@/components/media/lightbox"
import type { PublicGalleryPhoto } from "@/lib/queries/gallery"

type GalleryGridProps = {
  photos: PublicGalleryPhoto[]
}

/** Photo grid; each photo opens in the shared lightbox. */
export const GalleryGrid = ({ photos }: GalleryGridProps) => {
  const t = useTranslations("gallery")
  const [current, setCurrent] = useState<number | null>(null)

  const lightboxPhotos = useMemo(
    () =>
      photos.map((photo) => ({
        key: photo.id,
        url: photo.url,
        alt: photo.alt,
        title: photo.alt,
        credit: photo.credit,
      })),
    [photos]
  )

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4">
        {photos.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setCurrent(index)}
              aria-haspopup="dialog"
              className="group focus-visible:ring-primary relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <Image
                src={item.url}
                alt={t("open", { alt: item.alt })}
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
            </button>
          </li>
        ))}
      </ul>

      <Lightbox photos={lightboxPhotos} index={current} onIndexChange={setCurrent} />
    </>
  )
}
