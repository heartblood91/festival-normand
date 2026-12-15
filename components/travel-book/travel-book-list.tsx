"use client"

import { useLocale, useTranslations } from "next-intl"
import { AlertTriangle, Car, Clock, ExternalLink, House, X } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, FIELD, ICON_BUTTON } from "@/lib/ui/classes"
import { formatEventDate, formatEventDateRange, formatTime } from "@/lib/utils/format-date"
import { dayLabel } from "@/lib/travel-book/favorites"
import { isLocated, type DayPlan, type Leg, type Point } from "@/lib/travel-book/itinerary"
import {
  formatDuration,
  type DayTimes,
  type RoadLeg,
  type StopVisit,
} from "@/lib/travel-book/schedule"
import { legLink } from "@/lib/travel-book/nav-links"
import type { NavApp } from "@/lib/travel-book/trip-prefs"
import type { RoutePlanState } from "@/lib/travel-book/use-route-plan"
import { NAV_APP_NAME } from "@/components/travel-book/trip-setup"
import type { TravelBookEvent } from "@/lib/queries/travel-book"
import { fallbackLang } from "@/lib/i18n/db"
import { formatCity } from "@/lib/text/title-case"

type TravelBookListProps = {
  days: DayPlan<TravelBookEvent>[]
  /** Name of the start point the day routes leave from; null without one. */
  startName: string | null
  /** Only the visitor's own parcours can remove stops. */
  onRemove?: (event: TravelBookEvent) => void
  /** Visit day of a stop, for events open several nights; with onMoveToDay, a day picker. */
  dayOf?: (event: TravelBookEvent) => string | null
  onMoveToDay?: (event: TravelBookEvent, day: string) => void
  /** Theoretical road times of each day, aligned with `days`. */
  times?: (DayTimes | null)[]
  roads?: RoutePlanState["status"]
  navApp?: NavApp
  /** The start point itself, for the link back. */
  start?: Point | null
  /** The day ends back at the start point. */
  returnToStart?: boolean
}

const NOTE = "text-ev-meta mb-3 flex items-start gap-2 font-sans"
const TIGHT = "border-l-2 border-amber-400/70 bg-amber-950/30 py-2 pr-3 pl-2 text-amber-100"

/** "14:30 – 17:00", prefixed with the dates when the event spans several days. */
const stopTiming = (event: TravelBookEvent, locale: string) => {
  const start = formatTime(event.timeStart ?? undefined)
  const end = formatTime(event.timeEnd ?? undefined)
  const hours = start ? (end ? `${start} – ${end}` : start) : ""
  const range = event.dateStart ? formatEventDateRange(event.dateStart, event.dateEnd, locale) : ""
  const days = event.dateStart && range !== formatEventDate(event.dateStart, locale) ? range : ""
  return [days, hours].filter(Boolean).join(" · ")
}

const LegNote = ({ leg, previous }: { leg: Leg; previous: number }) => {
  const t = useTranslations("travelBook")
  if (leg.samePlace) {
    return (
      <p className="text-ed-mute text-ev-meta mb-3 flex items-center gap-2 font-sans">
        <span aria-hidden="true" className="flex w-8 shrink-0 justify-center">
          <span className="bg-primary/40 h-4 w-px" />
        </span>
        <span aria-hidden="true">{t("legSamePlace")}</span>
        <span className="sr-only">
          {t("legSamePlaceSr", { from: t("legFromStop", { n: previous }) })}
        </span>
      </p>
    )
  }
  const { km, fromTime, fromEnds, toTime } = leg.tight
  const message =
    fromTime === toTime
      ? t("legTightSame", { n: previous, time: toTime, km })
      : t(fromEnds ? "legTightEnd" : "legTightStart", { n: previous, fromTime, toTime, km })
  return (
    <p data-testid="leg-tight" className={cn(NOTE, TIGHT)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
      <span>{message}</span>
    </p>
  )
}

/** The drive that reaches a stop, by road, and when to set off. */
const RoadNote = ({ road, from }: { road: RoadLeg; from: string }) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const duration = formatDuration(road.minutes, locale)
  return (
    <p
      data-testid="leg-road"
      className="text-ed-mute text-ev-meta mb-3 flex items-center gap-2 font-sans"
    >
      <span aria-hidden="true" className="flex w-8 shrink-0 justify-center">
        <Car className="size-4" />
      </span>
      <span>
        {road.leaveAt
          ? t("legLeave", { duration, from, km: road.km, time: road.leaveAt })
          : t("legRoad", { duration, from, km: road.km })}
      </span>
    </p>
  )
}

/** The time on site the day's plan leaves, or why there is little or none. */
const VisitNote = ({ visit }: { visit: StopVisit }) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  if (visit.missed) {
    return (
      <p data-testid="visit-missed" className={cn(NOTE, TIGHT, "mt-2 mb-0")}>
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
        <span>{t("visitMissed", visit.missed)}</span>
      </p>
    )
  }
  const duration = visit.stay === null ? null : formatDuration(visit.stay, locale)
  if (visit.short && visit.leave && duration) {
    return (
      <p data-testid="visit-short" className={cn(NOTE, TIGHT, "mt-2 mb-0")}>
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
        <span>{t("visitShort", { duration, from: visit.arrive, to: visit.leave })}</span>
      </p>
    )
  }
  return (
    <p
      data-testid="visit"
      className="text-foreground text-ev-meta mt-2 flex items-center gap-2 font-sans"
    >
      <Clock className="text-primary size-4 shrink-0" aria-hidden="true" />
      <span>
        {visit.leave && duration
          ? t("visitWindow", { duration, from: visit.arrive, to: visit.leave })
          : t("visitFrom", { time: visit.arrive })}
      </span>
    </p>
  )
}

/** Guidance to one place in the visitor's app, from wherever they open it: one link per leg. */
const GoLink = ({
  app,
  point,
  label,
  place,
}: {
  app: NavApp
  point: Point
  label: string
  place: string
}) => {
  const t = useTranslations("travelBook")
  return (
    <a
      href={legLink(app, point)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(BUTTON_QUIET, "print:hidden")}
    >
      {label}
      <span className="sr-only"> {t("navNewWindow", { place })}</span>
      <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
    </a>
  )
}

export const TravelBookList = ({
  days,
  startName,
  onRemove,
  dayOf,
  onMoveToDay,
  times,
  roads = "off",
  navApp = "google",
  start = null,
  returnToStart = false,
}: TravelBookListProps) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const app = t(NAV_APP_NAME[navApp])
  const routed = days.some((day) => day.route !== null) || navApp === "waze"
  const note =
    roads === "ready" || roads === "loading"
      ? t("roadNote")
      : roads === "unavailable"
        ? t("roadUnavailable")
        : routed
          ? t("routeNote")
          : null

  return (
    <div>
      {note ? <p className="text-ed-mute text-ev-meta mb-6">{note}</p> : null}
      <p role="status" className="text-ed-mute text-ev-meta -mt-4 mb-6 empty:hidden print:hidden">
        {roads === "loading" ? t("roadLoading") : ""}
      </p>
      {days.map((day, index) => {
        const label = day.label ?? t("unknownDate")
        const dayTimes = times?.[index] ?? null
        const lastLocated = day.stops
          .map(({ event }) => event)
          .filter(isLocated)
          .at(-1)
        return (
          <section
            key={day.key || "unknown"}
            aria-labelledby={`parcours-day-${index}`}
            className="border-primary/25 mt-10 border-t pt-6 first-of-type:mt-0 first-of-type:border-t-0 first-of-type:pt-0 print:mt-6"
          >
            <h2
              id={`parcours-day-${index}`}
              // Focus lands here once the setup questions are answered.
              tabIndex={-1}
              className="text-foreground font-display text-[1.375rem] leading-tight font-medium first-letter:uppercase md:text-2xl print:break-after-avoid"
            >
              {label}
            </h2>
            <p className="text-ed-bone text-ev-meta mt-1">
              {t("count", { count: day.stops.length })}
              {dayTimes
                ? ` · ${t("dayDrive", {
                    duration: formatDuration(dayTimes.total.minutes, locale),
                    km: dayTimes.total.km,
                  })}`
                : null}
            </p>
            {dayTimes?.leaveAt && startName ? (
              <p className="text-foreground text-ev-meta mt-1">
                {dayTimes.back?.at
                  ? t("dayLeaveBack", {
                      place: startName,
                      time: dayTimes.leaveAt,
                      at: dayTimes.back.at,
                    })
                  : t("dayLeave", { place: startName, time: dayTimes.leaveAt })}
              </p>
            ) : null}
            {navApp === "waze" && lastLocated ? (
              <p className="text-ed-mute text-ev-meta mt-1 print:hidden">{t("wazeNote")}</p>
            ) : null}
            {day.route ? (
              <div className="print:hidden">
                <a
                  href={day.route.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(BUTTON_QUIET, "mt-1")}
                >
                  {startName
                    ? t(day.label ? "dayRouteFrom" : "dayRouteUndatedFrom", {
                        place: startName,
                        app,
                      })
                    : t(day.label ? "dayRoute" : "dayRouteUndated", { app })}
                  <span className="sr-only">
                    {" "}
                    {day.label ? t("dayRouteNewWindow", { day: day.label }) : t("routeNewWindow")}
                  </span>
                  <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
                </a>
                {day.route.stops < day.stops.length ? (
                  <p className="text-ed-mute text-ev-meta">
                    {t("routeCapped", { max: day.route.stops, app })}
                  </p>
                ) : null}
              </div>
            ) : null}
            <ol className="mt-3">
              {day.stops.map(({ event, number, leg }) => {
                const timing = stopTiming(event, locale)
                const road = dayTimes?.arriving[event.id]
                const visit = dayTimes?.visits[event.id]
                const previous = number - 1
                return (
                  <li
                    key={event.id}
                    className="border-primary/15 border-t py-4 first:border-t-0 print:break-inside-avoid"
                  >
                    {/* Road times win over the straight-line guess; a shared venue needs neither. */}
                    {road && !leg?.samePlace ? (
                      <RoadNote
                        road={road}
                        from={
                          road.fromStart && startName
                            ? startName
                            : t("legFromStop", { n: previous })
                        }
                      />
                    ) : leg && (leg.samePlace || !dayTimes) ? (
                      <LegNote leg={leg} previous={previous} />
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
                          {[event.location, formatCity(event.city)].filter(Boolean).join(" · ")}
                        </p>
                        {visit ? <VisitNote visit={visit} /> : null}
                        {isLocated(event) ? (
                          <GoLink
                            app={navApp}
                            point={event}
                            label={t("navGo", { app })}
                            place={event.title}
                          />
                        ) : null}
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
            {/* Without road times, the link home is still there. */}
            {startName && (dayTimes?.back || (returnToStart && lastLocated)) ? (
              <div
                data-testid="day-back"
                className="border-primary/15 text-ed-bone text-ev-meta flex items-start gap-4 border-t py-4 font-sans"
              >
                <span aria-hidden="true" className="flex w-8 shrink-0 justify-center">
                  <House className="text-ed-visitor mt-0.5 size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p>
                    {dayTimes?.back
                      ? dayTimes.back.leaveAt && dayTimes.back.at
                        ? t("backLeave", {
                            place: startName,
                            time: dayTimes.back.leaveAt,
                            at: dayTimes.back.at,
                            duration: formatDuration(dayTimes.back.minutes, locale),
                            km: dayTimes.back.km,
                          })
                        : t("backRoad", {
                            place: startName,
                            duration: formatDuration(dayTimes.back.minutes, locale),
                            km: dayTimes.back.km,
                          })
                      : t("backHome", { place: startName })}
                  </p>
                  {start ? (
                    <GoLink
                      app={navApp}
                      point={start}
                      label={t("navBack", { app })}
                      place={startName}
                    />
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}
