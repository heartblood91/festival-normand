import { getFormatter, getTranslations } from "next-intl/server"
import { ChevronDown } from "lucide-react"
import { EventSection } from "@/components/event-detail/event-section"
import { RatingStars } from "@/components/event-detail/rating-stars"
import { ReviewItem } from "@/components/event-detail/review-item"
import { ReviewsPanel } from "@/components/event-detail/reviews-panel"
import type { EventReviewSummary, PublicReview } from "@/lib/queries/reviews"
import { reviewWindow } from "@/lib/reviews/window"
import { formatFullDate } from "@/lib/utils/format-date"
import { BUTTON_QUIET, HEADING_3 } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

const REVIEWS_SHOWN = 3

type EventReviewsProps = {
  slug: string
  locale: string
  summary: EventReviewSummary
  dateStart: Date | string
  dateEnd: Date | string | null
}

const ReviewCharter = async () => {
  const t = await getTranslations("reviews")
  return (
    <div>
      <h3 className={HEADING_3}>{t("charterTitle")}</h3>
      <ul
        id="review-charter"
        className="text-ed-bone text-ev-meta md:text-ev-body marker:text-primary mt-3 ml-5 list-disc space-y-2"
      >
        <li>{t("charterVisit")}</li>
        <li>{t("charterCourtesy")}</li>
        <li>{t("charterPolitics")}</li>
        <li>{t("charterContact")}</li>
        <li>{t("charterDecision")}</li>
      </ul>
    </div>
  )
}

/**
 * Always rendered, so the page says where reviews stand. The state comes from
 * the real dates; the client panel only swaps it for an editor's preview.
 */
export const EventReviews = async ({
  slug,
  locale,
  summary,
  dateStart,
  dateEnd,
}: EventReviewsProps) => {
  const t = await getTranslations("reviews")
  const format = await getFormatter()
  const { state, opensAt } = reviewWindow(dateStart, dateEnd)
  const average = summary.average === null ? null : Math.round(summary.average * 10) / 10
  const latest = summary.reviews.slice(0, REVIEWS_SHOWN)
  const rest = summary.reviews.slice(REVIEWS_SHOWN)

  const renderReview = (review: PublicReview) => (
    <ReviewItem
      key={review.id}
      rating={review.rating}
      ratingLabel={t("rating", { value: review.rating })}
      authorName={review.authorName}
      meta={
        <time dateTime={review.createdAt}>
          {format.dateTime(new Date(review.createdAt), {
            dateStyle: "long",
            timeZone: "Europe/Paris",
          })}
        </time>
      }
      comment={review.comment}
      lang={review.locale === locale ? undefined : review.locale}
    />
  )

  const published =
    average !== null ? (
      <>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 [&:not(:first-child)]:mt-6">
          <RatingStars
            value={Math.round(average * 2) / 2}
            label={t("average", { value: format.number(average) })}
          />
          <span aria-hidden="true" className="text-foreground text-ev-data font-mono">
            {format.number(average)} / 5
          </span>
          <span className="text-ed-mute text-ev-meta">{t("count", { count: summary.count })}</span>
        </p>
        {latest.length > 0 ? <ul className="mt-6">{latest.map(renderReview)}</ul> : null}
        {rest.length > 0 ? (
          <details className="group">
            <summary
              className={cn(
                BUTTON_QUIET,
                "cursor-pointer list-none [&::-webkit-details-marker]:hidden"
              )}
            >
              {t("more", { count: rest.length })}
              <ChevronDown
                className="size-5 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </summary>
            <ul>{rest.map(renderReview)}</ul>
          </details>
        ) : null}
      </>
    ) : null

  return (
    <EventSection id="reviews-title" title={t("title")}>
      <ReviewsPanel
        slug={slug}
        locale={locale}
        state={state}
        upcomingText={t("upcoming", { date: formatFullDate(opensAt, locale) })}
        published={published}
        charter={<ReviewCharter />}
      />
    </EventSection>
  )
}
