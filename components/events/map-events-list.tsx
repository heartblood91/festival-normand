"use client"

import { useId, useMemo, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { ChevronDown, Crosshair, Expand } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET } from "@/lib/ui/classes"
import { formatEventDate } from "@/lib/utils/format-date"
import { formatCity } from "@/lib/text/title-case"
import type { MapEventItem } from "@/lib/queries/events"

type MapEventsListProps = {
  /** The events pinned on the map. */
  events: MapEventItem[]
  /** Those inside the map's view, as the map reports them after each move. */
  visibleIds: string[]
  onShow: (id: string) => void
  onShowAll: () => void
}

/**
 * The keyboard way into the map: the events inside its view, each one to show on the map
 * (centre and popup) or to open. Folded by default so the map page stays light.
 */
const MapEventsList = ({ events, visibleIds, onShow, onShowAll }: MapEventsListProps) => {
  const t = useTranslations("events")
  const locale = useLocale()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const visible = useMemo(() => {
    const ids = new Set(visibleIds)
    return events.filter((event) => ids.has(event.id))
  }, [events, visibleIds])

  return (
    <div className="border-primary/15 mt-4 border-b">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={cn(BUTTON_QUIET, "w-full justify-between text-left")}
      >
        {t("mapVisible", { count: visible.length })}
        <ChevronDown
          className={cn(
            "size-4 shrink-0 transition-transform motion-reduce:transition-none",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>
      <div id={panelId} hidden={!open} className="pb-4">
        {/* Always there: a button vanishing once used would drop the keyboard focus. */}
        <button type="button" onClick={onShowAll} className={cn(BUTTON_QUIET, "mb-2")}>
          <Expand className="size-4" aria-hidden="true" />
          {t("mapShowAll", { count: events.length })}
        </button>
        {visible.length === 0 ? (
          <p className="text-ed-mute text-ev-meta">{t("mapVisibleHint")}</p>
        ) : (
          <ul className="border-primary/15 divide-primary/15 divide-y border-t">
            {visible.map((event) => (
              <li
                key={event.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <Link
                    href={`/evenement/${event.slug}`}
                    className="text-foreground text-ev-body inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
                  >
                    {event.title}
                  </Link>
                  <p className="text-ed-mute text-ev-meta">
                    {[
                      event.city ? formatCity(event.city) : null,
                      event.dateStart ? formatEventDate(event.dateStart, locale) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {/* The name starts with the visible words, then says which event. */}
                <button
                  type="button"
                  onClick={() => onShow(event.id)}
                  aria-label={t("mapShowOnNamed", { title: event.title })}
                  className={cn(BUTTON_QUIET, "shrink-0")}
                >
                  <Crosshair className="size-4" aria-hidden="true" />
                  {t("mapShowOn")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export { MapEventsList }
