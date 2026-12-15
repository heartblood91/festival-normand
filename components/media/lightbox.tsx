"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { ICON_BUTTON } from "@/lib/ui/classes"
import { useSwipe } from "@/lib/ui/use-swipe"

export type LightboxPhoto = {
  /** Stable React key; event photos have no id, so the page builds one. */
  key: string
  url: string
  alt: string
  /** "fr" when an English page shows the French description of the photo. */
  lang?: string
  title?: string | null
  credit?: string | null
}

type LightboxProps = {
  photos: LightboxPhoto[]
  /** Index of the photo shown; null keeps the dialog closed. */
  index: number | null
  onIndexChange: (index: number | null) => void
}

/** Full-screen photo viewer shared by the event gallery and "Retour en images". */
export const Lightbox = ({ photos, index, onIndexChange }: LightboxProps) => {
  const t = useTranslations()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const total = photos.length
  const current = index ?? 0
  const photo = index === null ? null : photos[index]

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (index !== null && !dialog.open) dialog.showModal()
    if (index === null && dialog.open) dialog.close()
  }, [index])

  const go = (next: number) => onIndexChange((next + total) % total)
  const swipe = useSwipe((direction) => {
    if (total > 1) go(current + direction)
  })

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (total < 2 || index === null) return
    if (e.key === "ArrowLeft") go(current - 1)
    if (e.key === "ArrowRight") go(current + 1)
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault()
      onIndexChange(e.key === "Home" ? 0 : total - 1)
    }
  }

  // Previous and next photos, mounted invisibly so they are loaded before the visitor asks.
  const preloaded =
    total > 1
      ? [...new Set([(current - 1 + total) % total, (current + 1) % total])]
          .filter((i) => i !== current)
          .map((i) => photos[i])
      : []

  return (
    <dialog
      ref={dialogRef}
      data-lightbox
      aria-label={t("gallery.dialogLabel")}
      onClose={() => onIndexChange(null)}
      onKeyDown={handleKeyDown}
      onClick={(e) => {
        if (e.target === e.currentTarget) onIndexChange(null)
      }}
      className="bg-ed-bg-deep/95 text-foreground m-0 h-dvh max-h-none w-screen max-w-none p-0 font-sans backdrop:bg-black/80"
    >
      {photo ? (
        <div className="relative flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            {/* First in the DOM so the dialog focuses it; order-last only moves it visually. */}
            <button
              type="button"
              autoFocus
              onClick={() => onIndexChange(null)}
              aria-label={t("gallery.close")}
              className={cn(ICON_BUTTON, "order-last")}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <p aria-hidden="true" className="text-ed-bone font-mono text-[0.8125rem] tabular-nums">
              {total > 1 ? `${current + 1} / ${total}` : null}
            </p>
            <p aria-live="polite" className="sr-only">
              {t("gallery.position", { index: current + 1, total })}
            </p>
          </div>

          <figure
            {...swipe}
            className="relative flex min-h-0 flex-1 touch-pan-y touch-pinch-zoom flex-col px-4 pb-3 md:px-20 md:pb-6"
          >
            <div className="relative min-h-0 flex-1">
              <Image
                key={photo.key}
                src={photo.url}
                alt={photo.alt}
                lang={photo.lang}
                fill
                sizes="100vw"
                className="motion-safe:animate-pel-fade-in object-contain"
              />
            </div>
            {photo.title || photo.credit ? (
              <figcaption className="mx-auto mt-3 flex max-w-3xl flex-wrap items-baseline justify-center gap-x-3 gap-y-1 text-center">
                {photo.title ? (
                  <span className="text-ed-bone text-ev-meta">{photo.title}</span>
                ) : null}
                {photo.credit ? (
                  <span className="text-ed-mute text-ev-label">© {photo.credit}</span>
                ) : null}
              </figcaption>
            ) : null}
          </figure>

          {total > 1 ? (
            <div className="flex justify-center gap-6 px-4 py-3 md:contents">
              <button
                type="button"
                onClick={() => go(current - 1)}
                aria-label={t("a11y.previousPhoto")}
                className={cn(
                  ICON_BUTTON,
                  "size-12 md:absolute md:top-1/2 md:left-4 md:-translate-y-1/2"
                )}
              >
                <ChevronLeft className="size-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => go(current + 1)}
                aria-label={t("a11y.nextPhoto")}
                className={cn(
                  ICON_BUTTON,
                  "size-12 md:absolute md:top-1/2 md:right-4 md:-translate-y-1/2"
                )}
              >
                <ChevronRight className="size-6" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {preloaded.length > 0 ? (
            <div aria-hidden="true" className="invisible absolute inset-0 overflow-hidden">
              {preloaded.map((item) => (
                <Image key={item.key} src={item.url} alt="" fill sizes="100vw" loading="eager" />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  )
}
