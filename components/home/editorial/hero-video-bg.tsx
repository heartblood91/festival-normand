"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { ICON_BUTTON } from "@/lib/ui/classes"

const POSTER = "/images/hero-poster.jpg"
const MEDIA_CLASS =
  "absolute inset-0 h-full w-full object-cover [filter:saturate(0.85)_brightness(0.5)]"

type HeroVideoBgProps = {
  /** Null when no video is deployed: the still poster is shown instead of a 404 request. */
  src: string | null
}

// Cinematic hero background with a pause button (RGAA 13.8); starts paused when
// prefers-reduced-motion is set.
const HeroVideoBg = ({ src }: HeroVideoBgProps) => {
  const t = useTranslations("a11y")
  const videoRef = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const mql = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        video.pause()
        setPaused(true)
      } else {
        void video.play().catch(() => {})
        setPaused(false)
      }
    }

    apply(mql)
    mql.addEventListener("change", apply)
    return () => mql.removeEventListener("change", apply)
  }, [src])

  if (!src) {
    return (
      <Image
        src={POSTER}
        alt=""
        fill
        priority
        fetchPriority="high"
        sizes="100vw"
        className={MEDIA_CLASS}
      />
    )
  }

  const toggle = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      void video.play().catch(() => {})
      setPaused(false)
    } else {
      video.pause()
      setPaused(true)
    }
  }

  return (
    <>
      <video
        ref={videoRef}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster={POSTER}
        className={MEDIA_CLASS}
        aria-hidden="true"
        tabIndex={-1}
      >
        <source src={src} type="video/mp4" />
      </video>
      <button
        type="button"
        onClick={toggle}
        aria-label={paused ? t("playVideo") : t("pauseVideo")}
        className={cn(ICON_BUTTON, "absolute right-12 bottom-4 z-10 md:right-14")}
      >
        {paused ? (
          <Play className="size-5" aria-hidden="true" />
        ) : (
          <Pause className="size-5" aria-hidden="true" />
        )}
      </button>
    </>
  )
}

export { HeroVideoBg }
