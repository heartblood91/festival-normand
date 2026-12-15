"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { ICON_BUTTON } from "@/lib/ui/classes"
import { useSwipe } from "@/lib/ui/use-swipe"
import { Lightbox, type LightboxPhoto } from "@/components/media/lightbox"

type EventGalleryProps = {
  photos: LightboxPhoto[]
  /** The event page passes 1: photo 1 is the hero just above the gallery. */
  initialIndex?: number
}

/** Stage, thumbnails and lightbox; arrow keys belong to the lightbox only. */
export const EventGallery = ({ photos, initialIndex = 0 }: EventGalleryProps) => {
  const t = useTranslations()
  const total = photos.length
  const [index, setIndex] = useState(() => Math.max(0, Math.min(initialIndex, total - 1)))
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const thumbsRef = useRef<HTMLUListElement>(null)
  // The strip only scrolls after a visitor action, so the first render never moves anything.
  const moved = useRef(false)

  const select = (next: number) => {
    moved.current = true
    setIndex(next)
  }
  const step = (offset: number) => select((index + offset + total) % total)
  const swipe = useSwipe((direction) => {
    if (total > 1) step(direction)
  })

  useEffect(() => {
    const list = thumbsRef.current
    const thumb = list?.children[index] as HTMLElement | undefined
    if (!list || !thumb || !moved.current) return
    // Not scrollIntoView: it would also scroll the page under the sticky header.
    list.scrollLeft = thumb.offsetLeft - (list.clientWidth - thumb.offsetWidth) / 2
  }, [index])

  const photo = photos[index]
  if (!photo) return null

  return (
    <>
      <div
        role="region"
        aria-roledescription={t("a11y.carousel")}
        aria-label={t("a11y.photoGallery")}
      >
        <div className="relative lg:max-w-4xl">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={
              // Untitled photos share the event name as alt: the position tells them apart.
              total > 1
                ? t("gallery.openNumbered", { index: index + 1, total, alt: photo.alt })
                : t("gallery.open", { alt: photo.alt })
            }
            onClick={() => setLightboxIndex(index)}
            {...swipe}
            className="bg-ed-bg-deep relative block aspect-[4/3] w-full cursor-zoom-in touch-pan-y touch-pinch-zoom overflow-hidden sm:aspect-[16/10]"
          >
            <Image
              key={photo.key}
              src={photo.url}
              alt=""
              fill
              sizes="(min-width: 1024px) 896px, 100vw"
              className="motion-safe:animate-pel-fade-in object-contain"
            />
            <span
              aria-hidden="true"
              className="bg-ed-bg-deep/75 text-foreground text-ev-label absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 font-medium backdrop-blur-sm"
            >
              <Maximize2 className="size-3.5" />
              {t("gallery.enlarge")}
            </span>
          </button>
          {total > 1 ? (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={t("a11y.previousPhoto")}
                className={cn(ICON_BUTTON, "absolute top-1/2 left-3 -translate-y-1/2")}
              >
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={t("a11y.nextPhoto")}
                className={cn(ICON_BUTTON, "absolute top-1/2 right-3 -translate-y-1/2")}
              >
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 lg:max-w-4xl">
          {total > 1 ? (
            <span
              aria-hidden="true"
              className="text-ed-mute font-mono text-[0.8125rem] tabular-nums"
            >
              {index + 1} / {total}
            </span>
          ) : null}
          {photo.title ? <span className="text-ed-bone text-ev-meta">{photo.title}</span> : null}
          {photo.credit ? (
            <span className="text-ed-mute text-ev-label">© {photo.credit}</span>
          ) : null}
        </div>

        {total > 1 ? (
          <>
            <p role="status" className="sr-only">
              {t("a11y.photo", { current: index + 1, total })}
            </p>
            <ul
              ref={thumbsRef}
              className="relative mt-3 flex gap-2 overflow-x-auto p-1 motion-safe:scroll-smooth lg:max-w-4xl"
            >
              {photos.map((item, i) => (
                <li key={item.key} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => select(i)}
                    aria-label={t("a11y.photo", { current: i + 1, total })}
                    aria-current={i === index ? "true" : undefined}
                    className="aria-[current=true]:border-primary relative block h-16 w-24 border-2 border-transparent opacity-70 transition-opacity duration-150 hover:opacity-100 aria-[current=true]:opacity-100"
                  >
                    <Image src={item.url} alt="" fill sizes="96px" className="object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <Lightbox
        photos={photos}
        index={lightboxIndex}
        onIndexChange={(next) => {
          if (next !== null) select(next)
          setLightboxIndex(next)
        }}
      />
    </>
  )
}
