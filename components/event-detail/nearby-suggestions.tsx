import { getTranslations } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { HEADING_3 } from "@/lib/ui/classes"
import { formatEventDateRange } from "@/lib/utils/format-date"
import { NEARBY_SUGGESTION_RADIUS_KM } from "@/lib/events/nearby"
import { FavoriteButton } from "@/components/travel-book/favorite-button"
import type { NeighbourEvent } from "@/lib/queries/events"
import { fallbackLang } from "@/lib/i18n/db"
import { formatCity } from "@/lib/text/title-case"

type NearbySuggestionsProps = {
  items: NeighbourEvent[]
  sameDay: boolean
  /** False when the map is left out: the numbers then refer to nothing. */
  withMap: boolean
  locale: string
  /** Past edition: the neighbours are archived too and cannot join a parcours. */
  archived?: boolean
}

// Readable counterpart of the map: same numbers as the map markers.
const NearbySuggestions = async ({
  items,
  sameDay,
  withMap,
  locale,
  archived = false,
}: NearbySuggestionsProps) => {
  const t = await getTranslations()

  if (items.length === 0) return null

  return (
    <section aria-labelledby="nearby-heading" className="mt-10">
      <h3 id="nearby-heading" className={HEADING_3}>
        {t(sameDay ? "events.nearbySameDay" : "events.nearbyClosest")}
      </h3>
      <p className="text-ed-mute text-ev-meta mt-1">
        {t(sameDay ? "events.nearbySameDayHint" : "events.nearbyClosestHint", {
          radius: NEARBY_SUGGESTION_RADIUS_KM,
        })}
        {withMap ? ` ${t("events.nearbyMapHint")}` : null}
      </p>
      <ol className="mt-4">
        {items.map((item, index) => (
          <li
            key={item.slug}
            className="border-primary/15 flex items-center gap-3 border-t py-2 first:border-t-0"
          >
            <Link
              href={`/evenement/${item.slug}`}
              className="hover:text-primary group flex min-h-11 min-w-0 flex-1 items-start gap-3 py-1"
            >
              <span
                aria-hidden="true"
                className="border-primary/60 text-primary mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-[0.8125rem]"
              >
                {index + 1}
              </span>
              <span className="min-w-0">
                <span
                  lang={fallbackLang(item, "title")}
                  className="text-foreground group-hover:text-primary block text-base leading-snug font-medium break-words"
                >
                  {item.title}
                </span>
                <span className="text-ed-mute text-ev-meta block">
                  {formatCity(item.city)} · {t("events.distanceKm", { distance: item.distanceKm })}
                  {item.dateStart
                    ? ` · ${formatEventDateRange(item.dateStart, item.dateEnd, locale)}`
                    : null}
                </span>
              </span>
            </Link>
            {archived ? null : (
              <FavoriteButton eventId={item.id} title={item.title} dateStart={item.dateStart} />
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

export { NearbySuggestions }
