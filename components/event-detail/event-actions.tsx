"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Archive, ExternalLink } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, BUTTON_SECONDARY, ESSENTIALS_GRID } from "@/lib/ui/classes"
import { MAX_STOPS, MAX_STOPS_PER_DAY, type StopOutcome } from "@/lib/travel-book/favorites"
import { useFavorites } from "@/lib/travel-book/use-favorites"
import { FavoriteButton } from "@/components/travel-book/favorite-button"

type EventActionsProps = {
  eventId: string
  title: string
  dateStart: string | Date | null
  /** Null when the event has neither usable coordinates nor an address. */
  directionsHref: string | null
  /** Year of a past edition: its events cannot join a parcours any more. */
  archivedYear?: number | null
  className?: string
}

// Tighter than the shared controls so both buttons fit side by side in the « Quand » column.
const ACTION_FIT = "px-3.5 gap-1.5"

/** Parcours button, Itinéraire and the status line that announces the parcours changes. */
export const EventActions = ({
  eventId,
  title,
  dateStart,
  directionsHref,
  archivedYear = null,
  className,
}: EventActionsProps) => {
  const t = useTranslations()
  const { ids } = useFavorites()
  const [status, setStatus] = useState("")
  const saved = ids.includes(eventId)
  const pair = !archivedYear && directionsHref !== null

  const announce = (outcome: StopOutcome, count: number, persisted: boolean) => {
    // Said every time the browser refuses to keep the change, never a silent false "added".
    const note = persisted ? "" : ` ${t("travelBook.notPersisted")}`
    if (outcome === "added") setStatus(`${t("travelBook.statusAdded", { count })}${note}`)
    if (outcome === "removed") setStatus(`${t("travelBook.statusRemoved")}${note}`)
    if (outcome === "full") setStatus(t("travelBook.full", { max: MAX_STOPS }))
    if (outcome === "dayFull") setStatus(t("travelBook.dayFull", { max: MAX_STOPS_PER_DAY }))
  }

  // The buttons stay together and stop on the strip's first vertical rule: the « Quand » | « Où »
  // line on a wide screen, the « Tarif » | « Accessibilité » line on a tablet, the full width on a
  // phone. Side by side when they fit, one under the other otherwise.
  return (
    <div className={cn("mx-auto max-w-7xl px-4 md:px-6", className)}>
      {archivedYear ? (
        <p
          data-testid="archive-actions-notice"
          className="text-ed-bone text-ev-meta mb-4 flex items-start gap-2 font-sans"
        >
          <Archive className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t("events.archiveActions", { year: archivedYear })}
        </p>
      ) : null}
      <div className={cn("grid grid-cols-2 items-center gap-y-3", ESSENTIALS_GRID)}>
        <div data-testid="event-actions" className="col-span-2 flex flex-wrap gap-2 sm:col-span-1">
          {archivedYear ? null : (
            <FavoriteButton
              eventId={eventId}
              title={title}
              dateStart={dateStart}
              variant="action"
              onToggle={announce}
              className={cn(ACTION_FIT, "grow")}
            />
          )}
          {directionsHref ? (
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(BUTTON_SECONDARY, ACTION_FIT, pair ? "grow" : "xs:w-auto w-full")}
            >
              {t("events.directions")}
              <ExternalLink className="size-4" aria-hidden="true" />
              <span className="sr-only"> {t("a11y.newTab")}</span>
            </a>
          ) : null}
        </div>
        {saved ? (
          <div className="col-span-2 sm:col-span-1 sm:pl-4 lg:px-6">
            <Link href="/parcours" className={BUTTON_QUIET}>
              {t("travelBook.link")}
            </Link>
          </div>
        ) : null}
      </div>
      <p role="status" className="text-ed-bone text-ev-meta mt-2 min-h-6">
        {status}
      </p>
    </div>
  )
}
