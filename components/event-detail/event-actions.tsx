"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { ExternalLink } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, BUTTON_SECONDARY } from "@/lib/ui/classes"
import { MAX_STOPS, MAX_STOPS_PER_DAY, type StopOutcome } from "@/lib/travel-book/favorites"
import { useFavorites } from "@/lib/travel-book/use-favorites"
import { FavoriteButton } from "@/components/travel-book/favorite-button"

type EventActionsProps = {
  eventId: string
  title: string
  dateStart: string | Date | null
  /** Null when the event has neither usable coordinates nor an address. */
  directionsHref: string | null
  className?: string
}

/** Parcours button, Itinéraire and the status line that announces the parcours changes. */
export const EventActions = ({
  eventId,
  title,
  dateStart,
  directionsHref,
  className,
}: EventActionsProps) => {
  const t = useTranslations()
  const { ids } = useFavorites()
  const [status, setStatus] = useState("")
  const saved = ids.includes(eventId)

  const announce = (outcome: StopOutcome, count: number) => {
    if (outcome === "added") setStatus(t("travelBook.statusAdded", { count }))
    if (outcome === "removed") setStatus(t("travelBook.statusRemoved"))
    if (outcome === "full") setStatus(t("travelBook.full", { max: MAX_STOPS }))
    if (outcome === "dayFull") setStatus(t("travelBook.dayFull", { max: MAX_STOPS_PER_DAY }))
  }

  return (
    <div className={cn("mx-auto max-w-7xl px-4 md:px-6", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <FavoriteButton
          eventId={eventId}
          title={title}
          dateStart={dateStart}
          variant="action"
          onToggle={announce}
        />
        {directionsHref ? (
          <a
            href={directionsHref}
            target="_blank"
            rel="noopener noreferrer"
            className={BUTTON_SECONDARY}
          >
            {t("events.directions")}
            <ExternalLink className="size-5" aria-hidden="true" />
            <span className="sr-only"> {t("a11y.newTab")}</span>
          </a>
        ) : null}
        {saved ? (
          <Link href="/parcours" className={cn(BUTTON_QUIET, "self-center sm:self-auto")}>
            {t("travelBook.link")}
          </Link>
        ) : null}
      </div>
      <p role="status" className="text-ed-bone text-ev-meta mt-3 min-h-6">
        {status}
      </p>
    </div>
  )
}
