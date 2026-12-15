"use client"

import { useId, useState } from "react"
import dynamic from "next/dynamic"
import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { isLocated, type DayPlan } from "@/lib/travel-book/itinerary"
import type { StartPoint } from "@/lib/travel-book/start-point"
import { MapBoundary } from "@/components/editorial/map-boundary"
import type { TravelBookEvent } from "@/lib/queries/travel-book"
import { formatCity } from "@/lib/text/title-case"

const TravelBookMapCanvas = dynamic(
  () => import("./travel-book-map-canvas").then((mod) => ({ default: mod.TravelBookMapCanvas })),
  {
    ssr: false,
    loading: () => (
      <div className="bg-ed-bg-soft h-[300px] w-full motion-safe:animate-pulse md:h-[420px]" />
    ),
  }
)

type TravelBookMapProps = {
  days: DayPlan<TravelBookEvent>[]
  start: StartPoint | null
  /** Name of the start point, as the list shows it. */
  startName: string | null
}

/** "vendredi 21" from a "2027-05-21" day key, in the festival's time zone. */
const shortDay = (key: string, locale: string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
  }).format(new Date(`${key}T12:00:00Z`))

/** One day at a time: pins carry the day's list numbers, so two days never mix their 1, 2, 3. */
export const TravelBookMap = ({ days, start, startName }: TravelBookMapProps) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const groupName = useId()
  const [selected, setSelected] = useState<string | null>(null)

  const mapped = days
    .map((day) => ({
      key: day.key,
      label: day.label,
      stops: day.stops
        .filter(({ event }) => isLocated(event))
        .map(({ event, number }) => ({
          id: event.id,
          number,
          title: event.title,
          city: formatCity(event.city),
          slug: event.slug,
          latitude: event.latitude as number,
          longitude: event.longitude as number,
        })),
    }))
    .filter((day) => day.stops.length > 0)
  if (mapped.length === 0) return null

  // A removed day falls back to the first one still on the map.
  const shown = mapped.find((day) => day.key === selected) ?? mapped[0]
  const shorts = mapped.map((day) =>
    day.label ? shortDay(day.key, locale) : t("unknownDateShort")
  )
  // Days of different months could share "vendredi 21": then the full labels are needed.
  const options = mapped.map((day, index) =>
    shorts.indexOf(shorts[index]) === shorts.lastIndexOf(shorts[index])
      ? shorts[index]
      : (day.label ?? t("unknownDateShort"))
  )

  // A canvas map does not print reliably: the printed page keeps the list only.
  return (
    <section aria-label={t("mapTitle")} className="print:hidden">
      {mapped.length > 1 ? (
        <fieldset className="mb-3">
          <legend className="text-ed-bone text-ev-label mb-2 font-sans font-medium">
            {t("mapDayLegend")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {mapped.map((day, index) => (
              <label
                key={day.key || "unknown"}
                className={cn(
                  "border-primary/50 text-primary hover:bg-primary/10 text-ev-meta inline-flex min-h-11 cursor-pointer items-center gap-2 border px-4 font-sans font-medium transition-colors first-letter:uppercase",
                  "has-checked:bg-primary has-checked:text-primary-foreground has-checked:border-primary",
                  "has-focus-visible:outline-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={day.key}
                  checked={day.key === shown.key}
                  onChange={() => setSelected(day.key)}
                  className="sr-only"
                />
                {options[index]}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <MapBoundary>
        <TravelBookMapCanvas
          stops={shown.stops}
          start={
            start && startName
              ? { name: startName, latitude: start.latitude, longitude: start.longitude }
              : null
          }
        />
      </MapBoundary>
      <ul className="text-ed-bone text-ev-meta mt-3 flex flex-col gap-2 font-sans">
        <li className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="bg-primary text-primary-foreground border-ed-cream flex size-6 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs"
          >
            1
          </span>
          <span className="first-letter:uppercase">
            {shown.label ? t("mapDayStops", { day: shown.label }) : t("mapUndatedStops")}
          </span>
        </li>
        {start && startName ? (
          <li className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="border-ed-bg-deep bg-ed-cream text-ed-bg-deep flex size-6 shrink-0 items-center justify-center rounded-[5px] border-2"
            >
              <svg width="13" height="13" viewBox="0 0 24 24">
                <path d="M5 21V3" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M6 4h13l-3.5 4.5L19 13H6z" fill="currentColor" />
              </svg>
            </span>
            <span>{t("mapStart", { place: startName })}</span>
          </li>
        ) : null}
      </ul>
    </section>
  )
}
