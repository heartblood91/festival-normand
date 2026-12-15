import { Link } from "@/lib/i18n/routing"
import { getLocale, getTranslations } from "next-intl/server"
import { Accessibility, HandHeart, MapPin, Ticket } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatEventDateRange, formatFullDateRange, formatTime } from "@/lib/utils/format-date"
import { formatCity } from "@/lib/text/title-case"
import { HEADING_3 } from "@/lib/ui/classes"
import { DEFAULT_EVENT_IMAGE } from "@/lib/events/default-image"
import { EventThumb } from "@/components/editorial/event-thumb"
import { FavoriteButton } from "@/components/travel-book/favorite-button"
import { isPassPatrimoineUrl } from "@/lib/pass-patrimoine/url"
import { archivedEditionYear } from "@/lib/festival/programme-edition"
import { getCurrentEdition } from "@/lib/queries/edition"
import { getGenericCoverUrls, type EventCardItem } from "@/lib/queries/events"
import { fallbackLang } from "@/lib/i18n/db"

type EventListCardProps = {
  event: EventCardItem
  className?: string
  priority?: boolean
  /** Pass Patrimoine switched on in the site settings. */
  showPass?: boolean
  /** Past editions: the weekday alone does not say which year. */
  showYear?: boolean
}

const EventListCard = async ({
  event,
  className,
  priority = false,
  showPass = false,
  showYear = false,
}: EventListCardProps) => {
  const locale = await getLocale()
  const t = await getTranslations()
  const { year } = await getCurrentEdition()
  // Past editions are for inspiration: their events cannot join a parcours.
  const archived = archivedEditionYear(event.dateStart, year) !== null
  const place = [event.location?.trim(), formatCity(event.city)].filter(Boolean).join(", ")
  const date = showYear
    ? formatFullDateRange(event.dateStart, event.dateEnd, locale)
    : formatEventDateRange(event.dateStart, event.dateEnd, locale)
  const time = formatTime(event.timeStart ?? undefined)
  // Same choice as the event page: a photo of the place before any festival poster.
  const generic = await getGenericCoverUrls()
  const cover =
    [event.coverImage, ...event.images].find((url) => url && !generic.includes(url)) ??
    event.coverImage ??
    DEFAULT_EVENT_IMAGE
  const poster = generic.includes(cover)

  // The favourite button is a sibling of the link: a button inside a link is invalid.
  return (
    <div className={cn("relative", className)}>
      <Link
        href={`/evenement/${event.slug}`}
        className="group flex h-full flex-col outline-offset-4"
      >
        <div className="relative">
          <EventThumb
            coverImage={cover}
            fit={poster ? "contain" : "cover"}
            category={event.category}
            title={event.title}
            seed={event.slug}
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="aspect-[16/10] w-full border-0"
          />
          {event.fundraisingUrl ? (
            <span
              className="bg-primary text-primary-foreground text-ev-label absolute right-3 bottom-3 flex items-center gap-1.5 px-2 py-1 font-sans font-semibold"
              title={t("fundraising.badgeLabel")}
            >
              <HandHeart className="size-3.5" aria-hidden="true" />
              {t("fundraising.badge")}
            </span>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5 pt-4">
          <h3
            lang={fallbackLang(event, "title")}
            className={cn(HEADING_3, "group-hover:text-primary transition-colors")}
          >
            {event.title}
          </h3>
          {place ? <p className="text-ev-meta text-ed-bone font-sans">{place}</p> : null}
          {typeof event.distanceKm === "number" ? (
            <p
              data-testid="event-card-distance"
              className="text-ev-meta text-primary flex items-center gap-1.5 font-sans font-medium"
            >
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              {t("events.cardDistance", { distance: event.distanceKm })}
            </p>
          ) : null}
          <p className="text-ev-meta text-ed-mute font-sans first-letter:uppercase">
            {date}
            {time ? ` · ${time}` : ""}
          </p>
          <p className="text-ev-label text-primary flex flex-wrap gap-x-3 font-sans font-medium">
            <span>{t(`categories.${event.category}`)}</span>
            {event.accessible ? (
              <span className="inline-flex items-center gap-1">
                <Accessibility className="size-3.5" aria-hidden="true" />
                {t("events.accessible")}
              </span>
            ) : null}
            {showPass && isPassPatrimoineUrl(event.passPatrimoineUrl) ? (
              <span
                className="inline-flex items-center gap-1"
                data-testid="pass-patrimoine-card-badge"
              >
                <Ticket className="size-3.5" aria-hidden="true" />
                <span aria-hidden="true">{t("passPatrimoine.cardBadge")}</span>
                <span className="sr-only">{t("passPatrimoine.cardBadgeLabel")}</span>
              </span>
            ) : null}
          </p>
        </div>
      </Link>
      {archived ? null : (
        <FavoriteButton
          eventId={event.id}
          title={event.title}
          dateStart={event.dateStart}
          className="absolute top-2 right-2"
        />
      )}
    </div>
  )
}

export { EventListCard }
