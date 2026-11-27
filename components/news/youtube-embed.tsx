"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Play } from "lucide-react"

const YOUTUBE_REGEX = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]+)/

export const extractYouTubeId = (url: string): string | null =>
  url.match(YOUTUBE_REGEX)?.[1] ?? null

/**
 * Click-to-load YouTube player: nothing is requested from YouTube until the visitor
 * asks for the video, and the player keeps an explicit title (RGAA 2.2).
 */
export const YouTubeEmbed = ({ videoId, title }: { videoId: string; title?: string }) => {
  const t = useTranslations("video")
  const [playing, setPlaying] = useState(false)
  // Editors often paste the bare URL as link text: it makes a poor title.
  const name = title && !/^https?:\/\//.test(title) ? title : t("fallbackTitle")

  return (
    <div className="border-primary/20 my-7 aspect-video w-full overflow-hidden border">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
          title={name}
          // The play button disappears: keep keyboard focus on the player.
          ref={(element) => element?.focus()}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group flex h-full w-full flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_70%)] p-6 text-center -outline-offset-2"
        >
          <span className="bg-primary text-primary-foreground flex size-16 items-center justify-center rounded-full">
            <Play className="size-7 translate-x-0.5" aria-hidden="true" />
          </span>
          <span className="text-foreground font-display text-lg italic">
            {t("play", { title: name })}
          </span>{" "}
          <span className="text-muted-foreground text-xs">{t("thirdParty")}</span>
        </button>
      )}
    </div>
  )
}
