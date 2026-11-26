"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Eye } from "lucide-react"
import { ReviewForm } from "@/components/event-detail/review-form"
import { ReviewItem } from "@/components/event-detail/review-item"
import { canPreviewReviews } from "@/lib/actions/review-preview"
import type { ReviewState } from "@/lib/reviews/window"

const PREVIEW_PARAM = "apercu-avis"
const PREVIEW_STATES: Record<string, ReviewState> = {
  "a-venir": "upcoming",
  ouvert: "open",
  ferme: "closed",
}
const SAMPLES = [
  { key: "one", rating: 5 },
  { key: "two", rating: 4 },
  { key: "three", rating: 5 },
] as const

type ReviewsPanelProps = {
  slug: string
  locale: string
  /** From the real dates, computed on the server. */
  state: ReviewState
  upcomingText: string
  /** Server-rendered summary and list of approved reviews, or null. */
  published: ReactNode
  charter: ReactNode
}

export const ReviewsPanel = ({
  slug,
  locale,
  state,
  upcomingText,
  published,
  charter,
}: ReviewsPanelProps) => {
  const t = useTranslations("reviews")
  const [preview, setPreview] = useState<ReviewState | null>(null)

  // Only a signed-in editor gets the preview; the server re-checks the role.
  useEffect(() => {
    const requested = PREVIEW_STATES[
      new URLSearchParams(window.location.search).get(PREVIEW_PARAM) ?? ""
    ] as ReviewState | undefined
    if (!requested) return
    let active = true
    canPreviewReviews()
      .then((allowed) => {
        if (active && allowed) setPreview(requested)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const shown = preview ?? state
  const open = shown === "open"
  const samples = preview === "open"

  return (
    <div data-review-state={shown}>
      {preview ? (
        <p className="border-primary/60 bg-primary/10 text-foreground text-ev-meta mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 border-l-2 px-4 py-3">
          <Eye className="text-primary size-5 shrink-0" aria-hidden="true" />
          <strong className="font-semibold">{t("previewBadge")}</strong>
          <span>{t("previewState", { state: preview })}</span>
        </p>
      ) : null}
      <div className={open ? "lg:grid lg:grid-cols-12 lg:gap-x-12" : undefined}>
        <div className={open ? "lg:col-span-7" : "max-w-[65ch]"}>
          {shown === "upcoming" ? (
            <p className="text-ed-bone text-ev-body">{upcomingText}</p>
          ) : null}
          {shown === "closed" ? <p className="text-ed-bone text-ev-body">{t("closed")}</p> : null}
          {samples ? (
            <div className="[&:not(:first-child)]:mt-6">
              <p className="text-ed-mute text-ev-meta">{t("samplesTitle")}</p>
              <ul className="mt-3" data-review-samples>
                {SAMPLES.map(({ key, rating }) => (
                  <ReviewItem
                    key={key}
                    rating={rating}
                    ratingLabel={t("rating", { value: rating })}
                    authorName={t(`samples.${key}.author`)}
                    meta={
                      <span className="border-primary/60 text-primary text-ev-label border px-1.5 py-0.5">
                        {t("sampleLabel")}
                      </span>
                    }
                    comment={t(`samples.${key}.comment`)}
                  />
                ))}
              </ul>
            </div>
          ) : null}
          {published ? (
            <div className="[&:not(:first-child)]:mt-6">{published}</div>
          ) : open && !samples ? (
            <p className="text-ed-bone text-ev-body max-w-[65ch]">{t("empty")}</p>
          ) : null}
        </div>
        {open ? (
          <div className="mt-12 lg:col-span-5 lg:mt-0">
            {charter}
            <ReviewForm slug={slug} locale={locale} preview={preview === "open"} />
          </div>
        ) : null}
      </div>
    </div>
  )
}
