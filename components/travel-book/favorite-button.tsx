"use client"

import { useId } from "react"
import { useTranslations } from "next-intl"
import { MapPinCheck, MapPinPlus } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY, ICON_BUTTON } from "@/lib/ui/classes"
import {
  MAX_STOPS,
  MAX_STOPS_PER_DAY,
  refusal,
  stopDay,
  type StopOutcome,
} from "@/lib/travel-book/favorites"
import { useFavorites } from "@/lib/travel-book/use-favorites"

type FavoriteButtonProps = {
  eventId: string
  title: string
  /** Drives the per-day limit; null for an event without a date. */
  dateStart: string | Date | null
  /** "icon" sits on cards and in lists; "action" is the event page's main button. */
  variant?: "icon" | "action"
  className?: string
  /** Lets the event page announce the outcome in its status line. */
  onToggle?: (outcome: StopOutcome, count: number, persisted: boolean) => void
}

export const FavoriteButton = ({
  eventId,
  title,
  dateStart,
  variant = "icon",
  className,
  onToggle,
}: FavoriteButtonProps) => {
  const t = useTranslations("travelBook")
  const reasonId = useId()
  const { ids, days, toggle } = useFavorites()
  const day = stopDay(dateStart)
  const saved = ids.includes(eventId)
  const refused = saved ? null : refusal(ids, days, day)
  const refusedShort = refused
    ? refused === "full"
      ? t("fullShort", { max: MAX_STOPS })
      : t("dayFullShort", { max: MAX_STOPS_PER_DAY })
    : null
  const Icon = saved ? MapPinCheck : MapPinPlus

  const onClick = () => {
    const { outcome, count, persisted } = toggle(eventId, day)
    onToggle?.(outcome, count, persisted)
    if (onToggle) return
    // Cards have no status line of their own: a refusal or an unsaved change gets a toast.
    if (outcome === "full" || outcome === "dayFull") {
      toast(
        outcome === "full"
          ? t("full", { max: MAX_STOPS })
          : t("dayFull", { max: MAX_STOPS_PER_DAY })
      )
    } else if (!persisted) {
      toast(t("notPersisted"))
    }
  }

  // Outside the button, so the reason describes it without joining its name.
  const reason = refused ? (
    <span id={reasonId} className="sr-only">
      {refusedShort}
    </span>
  ) : null

  if (variant === "action") {
    return (
      <>
        <button
          type="button"
          onClick={onClick}
          aria-pressed={saved}
          aria-disabled={refused ? true : undefined}
          aria-describedby={refused ? reasonId : undefined}
          className={cn(
            saved ? BUTTON_SECONDARY : BUTTON_PRIMARY,
            refused && "cursor-not-allowed opacity-60",
            className
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
          {t(saved ? "added" : "add")}
        </button>
        {reason}
      </>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-disabled={refused ? true : undefined}
        aria-describedby={refused ? reasonId : undefined}
        aria-label={t("addNamed", { title })}
        title={refusedShort ?? t(saved ? "removeNamed" : "addNamed", { title })}
        className={cn(
          ICON_BUTTON,
          "print:hidden",
          saved &&
            "bg-primary text-primary-foreground border-primary hover:bg-ed-amber-soft hover:text-primary-foreground",
          refused && "cursor-not-allowed opacity-60",
          className
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </button>
      {reason}
    </>
  )
}
