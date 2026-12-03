import type { ReactNode } from "react"
import { RatingStars } from "@/components/event-detail/rating-stars"

type ReviewItemProps = {
  rating: number
  ratingLabel: string
  authorName: string
  /** The date, or the "Exemple" tag of a preview sample. */
  meta: ReactNode
  comment: string
  lang?: string
}

export const ReviewItem = ({
  rating,
  ratingLabel,
  authorName,
  meta,
  comment,
  lang,
}: ReviewItemProps) => (
  <li className="border-primary/15 border-t py-5">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <RatingStars value={rating} label={ratingLabel} />
      <p className="text-foreground text-ev-meta font-semibold">{authorName}</p>
      <p className="text-ed-mute text-ev-meta">{meta}</p>
    </div>
    <p
      lang={lang}
      className="text-ed-bone text-ev-body mt-2 max-w-[65ch] break-words whitespace-pre-line"
    >
      {comment}
    </p>
  </li>
)
