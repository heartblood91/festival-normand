"use client"

import { useLocale, useTranslations } from "next-intl"
import { X } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { ICON_BUTTON } from "@/lib/ui/classes"
import { formatEventDate, formatEventDateRange, formatTime } from "@/lib/utils/format-date"
import type { TravelBookGroup } from "@/lib/travel-book/favorites"
import type { TravelBookEvent } from "@/lib/queries/travel-book"

type TravelBookListProps = {
  groups: TravelBookGroup<TravelBookEvent>[]
  /** Only the visitor's own parcours can remove stops. */
  onRemove?: (event: TravelBookEvent) => void
}

/** "14:30 – 17:00", prefixed with the dates when the event spans several days. */
const stopTiming = (event: TravelBookEvent, locale: string) => {
  const start = formatTime(event.timeStart ?? undefined)
  const end = formatTime(event.timeEnd ?? undefined)
  const hours = start ? (end ? `${start} – ${end}` : start) : ""
  const range = event.dateStart ? formatEventDateRange(event.dateStart, event.dateEnd, locale) : ""
  const days = event.dateStart && range !== formatEventDate(event.dateStart, locale) ? range : ""
  return [days, hours].filter(Boolean).join(" · ")
}

export const TravelBookList = ({ groups, onRemove }: TravelBookListProps) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  // Stop numbers run across days, like the map pins.
  const starts = groups.reduce<number[]>(
    (acc, group, index) => [
      ...acc,
      index === 0 ? 1 : acc[index - 1] + groups[index - 1].events.length,
    ],
    []
  )

  return (
    <div className="space-y-10">
      {groups.map((group, index) => (
        <section key={group.key || "unknown"} aria-labelledby={`parcours-day-${index}`}>
          <h2
            id={`parcours-day-${index}`}
            className="text-foreground font-display text-[1.375rem] leading-tight font-medium first-letter:uppercase md:text-2xl"
          >
            {group.label ?? t("unknownDate")}
          </h2>
          <ol start={starts[index]} className="mt-3">
            {group.events.map((event, position) => {
              const number = starts[index] + position
              const timing = stopTiming(event, locale)
              return (
                <li
                  key={event.id}
                  className="border-primary/15 flex items-start gap-4 border-t py-4 first:border-t-0 print:break-inside-avoid"
                >
                  <span
                    aria-hidden="true"
                    className="bg-primary text-primary-foreground mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-sm"
                  >
                    {number}
                  </span>
                  <div className="min-w-0 flex-1">
                    {timing ? <p className="text-ed-mute text-ev-meta">{timing}</p> : null}
                    <p className="text-ev-data mt-0.5 font-semibold break-words">
                      <Link
                        href={`/evenement/${event.slug}`}
                        className="text-foreground hover:text-primary underline-offset-4 hover:underline"
                      >
                        <span className="sr-only">{t("stopPrefix", { n: number })} </span>
                        {event.title}
                      </Link>
                    </p>
                    <p className="text-ed-bone text-ev-meta mt-1">
                      {[event.location, event.city].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {onRemove ? (
                    <button
                      type="button"
                      data-remove-stop={event.id}
                      onClick={() => onRemove(event)}
                      aria-label={t("removeNamed", { title: event.title })}
                      className={cn(ICON_BUTTON, "print:hidden")}
                    >
                      <X className="size-5" aria-hidden="true" />
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
