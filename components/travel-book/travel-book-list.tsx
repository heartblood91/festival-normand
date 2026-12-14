"use client"

import { useLocale, useTranslations } from "next-intl"
import { ExternalLink, X } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, FIELD, ICON_BUTTON } from "@/lib/ui/classes"
import { formatEventDate, formatEventDateRange, formatTime } from "@/lib/utils/format-date"
import { dayLabel } from "@/lib/travel-book/favorites"
import type { DayPlan, TravelEstimate } from "@/lib/travel-book/itinerary"
import type { TravelBookEvent } from "@/lib/queries/travel-book"
import { fallbackLang } from "@/lib/i18n/db"

type TravelBookListProps = {
  days: DayPlan<TravelBookEvent>[]
  /** Name of the start point the first legs come from; null without one. */
  startName: string | null
  /** Only the visitor's own parcours can remove stops. */
  onRemove?: (event: TravelBookEvent) => void
  /** Visit day of a stop, for events open several nights; with onMoveToDay, a day picker. */
  dayOf?: (event: TravelBookEvent) => string | null
  onMoveToDay?: (event: TravelBookEvent, day: string) => void
}

type Translate = ReturnType<typeof useTranslations<"travelBook">>

/** "14:30 – 17:00", prefixed with the dates when the event spans several days. */
const stopTiming = (event: TravelBookEvent, locale: string) => {
  const start = formatTime(event.timeStart ?? undefined)
  const end = formatTime(event.timeEnd ?? undefined)
  const hours = start ? (end ? `${start} – ${end}` : start) : ""
  const range = event.dateStart ? formatEventDateRange(event.dateStart, event.dateEnd, locale) : ""
  const days = event.dateStart && range !== formatEventDate(event.dateStart, locale) ? range : ""
  return [days, hours].filter(Boolean).join(" · ")
}

/** "25 min", "1 h 05", "2 h". */
const shortDuration = (t: Translate, minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return t("durationMinutes", { minutes })
  if (rest === 0) return t("durationHoursOnly", { hours })
  return t("durationHours", { hours, minutes: String(rest).padStart(2, "0") })
}

/** "1 heure 5 minutes", for screen readers. */
const longDuration = (t: Translate, minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [
    hours > 0 ? t("durationLongHours", { count: hours }) : "",
    rest > 0 || hours === 0 ? t("durationLongMinutes", { count: rest }) : "",
  ]
    .filter(Boolean)
    .join(" ")
}

const Leg = ({
  leg,
  from,
  fromStart,
}: {
  leg: TravelEstimate
  from: string
  fromStart: boolean
}) => {
  const t = useTranslations("travelBook")
  const visible = leg.samePlace
    ? t("legSamePlace")
    : t("legShort", { duration: shortDuration(t, leg.minutes), km: leg.km })
  return (
    <p className="text-ed-mute text-ev-meta mb-3 flex items-center gap-2 font-sans">
      <span aria-hidden="true" className="flex w-8 shrink-0 justify-center">
        <span className="bg-primary/40 h-4 w-px" />
      </span>
      <span aria-hidden="true">
        {visible}
        {fromStart ? ` ${t("legFromStart", { place: from })}` : null}
      </span>
      <span className="sr-only">
        {leg.samePlace
          ? t("legSamePlaceSr", { from })
          : t("legSr", { duration: longDuration(t, leg.minutes), from, km: leg.km })}
      </span>
    </p>
  )
}

export const TravelBookList = ({
  days,
  startName,
  onRemove,
  dayOf,
  onMoveToDay,
}: TravelBookListProps) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const estimated = days.some((day) => day.total !== null)

  return (
    <div>
      {estimated ? (
        <p className="text-ed-mute text-ev-meta mb-6 max-w-[65ch]">{t("estimateNote")}</p>
      ) : null}
      {days.map((day, index) => {
        const label = day.label ?? t("unknownDate")
        return (
          <section
            key={day.key || "unknown"}
            aria-labelledby={`parcours-day-${index}`}
            className="border-primary/25 mt-10 border-t pt-6 first-of-type:mt-0 first-of-type:border-t-0 first-of-type:pt-0 print:mt-6"
          >
            <h2
              id={`parcours-day-${index}`}
              className="text-foreground font-display text-[1.375rem] leading-tight font-medium first-letter:uppercase md:text-2xl print:break-after-avoid"
            >
              {label}
            </h2>
            <p className="text-ed-bone text-ev-meta mt-1">
              {t("count", { count: day.stops.length })}
              {day.total ? (
                <>
                  <span aria-hidden="true">
                    {" · "}
                    {t("dayTotal", {
                      duration: shortDuration(t, day.total.minutes),
                      km: day.total.km,
                    })}
                  </span>
                  <span className="sr-only">
                    {` ${t("dayTotalSr", { duration: longDuration(t, day.total.minutes), km: day.total.km })}`}
                  </span>
                </>
              ) : null}
            </p>
            {day.route ? (
              <div className="print:hidden">
                <a
                  href={day.route.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(BUTTON_QUIET, "mt-1")}
                >
                  {day.label ? t("dayRoute") : t("dayRouteUndated")}
                  <span className="sr-only">
                    {" "}
                    {day.label ? t("dayRouteNewWindow", { day: day.label }) : t("routeNewWindow")}
                  </span>
                  <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
                </a>
                {day.route.stops < day.stops.length ? (
                  <p className="text-ed-mute text-ev-meta">
                    {t("routeCapped", { max: day.route.stops })}
                  </p>
                ) : null}
              </div>
            ) : null}
            <ol className="mt-3">
              {day.stops.map(({ event, number, leg }) => {
                const timing = stopTiming(event, locale)
                const fromStart = number === 1
                return (
                  <li
                    key={event.id}
                    className="border-primary/15 border-t py-4 first:border-t-0 print:break-inside-avoid"
                  >
                    {leg ? (
                      <Leg
                        leg={leg}
                        fromStart={fromStart}
                        from={fromStart ? (startName ?? "") : t("legFromStop", { n: number - 1 })}
                      />
                    ) : null}
                    <div className="flex items-start gap-4">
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
                            <span lang={fallbackLang(event, "title")}>{event.title}</span>
                          </Link>
                        </p>
                        <p className="text-ed-bone text-ev-meta mt-1">
                          {[event.location, event.city].filter(Boolean).join(" · ")}
                        </p>
                        {onMoveToDay && dayOf && event.visitDays.length > 1 ? (
                          <div className="mt-2 flex flex-col gap-1 print:hidden">
                            <label
                              htmlFor={`visit-day-${event.id}`}
                              className="text-ed-bone text-ev-label font-sans font-medium"
                            >
                              {t("visitDay")}
                            </label>
                            <select
                              id={`visit-day-${event.id}`}
                              value={dayOf(event) ?? event.visitDays[0]}
                              onChange={(change) => onMoveToDay(event, change.target.value)}
                              className={cn(
                                FIELD,
                                "min-h-11 w-auto max-w-full first-letter:uppercase"
                              )}
                            >
                              {event.visitDays.map((day) => (
                                <option key={day} value={day}>
                                  {dayLabel(day, locale)}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : null}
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
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
