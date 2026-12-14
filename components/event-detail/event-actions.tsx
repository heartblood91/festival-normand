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

  const announce = (outcome: StopOutcome, count: number, persisted: boolean) => {
    // Said every time the browser refuses to keep the change, never a silent false "added".
    const note = persisted ? "" : ` ${t("travelBook.notPersisted")}`
    if (outcome === "added") setStatus(`${t("travelBook.statusAdded", { count })}${note}`)
    if (outcome === "removed") setStatus(`${t("travelBook.statusRemoved")}${note}`)
    if (outcome === "full") setStatus(t("travelBook.full", { max: MAX_STOPS }))
    if (outcome === "dayFull") setStatus(t("travelBook.dayFull", { max: MAX_STOPS_PER_DAY }))
  }

  // Same columns as the essentials strip above: each action starts where a fact starts.
  return (
    <div className={cn("mx-auto max-w-7xl px-4 md:px-6", className)}>
      <div className={cn("grid gap-3 sm:grid-cols-2 sm:items-center sm:gap-x-0", ESSENTIALS_GRID)}>
        {archivedYear ? (
          <p
            data-testid="archive-actions-notice"
            className="text-ed-bone text-ev-meta flex items-start gap-2 font-sans sm:col-span-2 sm:pr-4 lg:col-span-2 lg:pr-6"
          >
            <Archive className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("events.archiveActions", { year: archivedYear })}
          </p>
        ) : (
          <div className="sm:pr-4 lg:pr-6">
            <FavoriteButton
              eventId={eventId}
              title={title}
              dateStart={dateStart}
              variant="action"
              onToggle={announce}
              className="w-full sm:w-auto"
            />
          </div>
        )}
        {directionsHref ? (
          <div
            className={cn(
              archivedYear
                ? "lg:border-l lg:border-transparent lg:px-6"
                : "sm:border-l sm:border-transparent sm:pl-4 lg:px-6"
            )}
          >
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(BUTTON_SECONDARY, "w-full sm:w-auto")}
            >
              {t("events.directions")}
              <ExternalLink className="size-5" aria-hidden="true" />
              <span className="sr-only"> {t("a11y.newTab")}</span>
            </a>
          </div>
        ) : null}
        {saved ? (
          <div className="justify-self-center sm:col-span-2 sm:justify-self-start lg:col-span-1 lg:border-l lg:border-transparent lg:px-6">
            <Link href="/parcours" className={BUTTON_QUIET}>
              {t("travelBook.link")}
            </Link>
          </div>
        ) : null}
      </div>
      <p role="status" className="text-ed-bone text-ev-meta mt-3 min-h-6">
        {status}
      </p>
    </div>
  )
}
