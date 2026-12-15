"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Route } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { CHANGE_EVENT, useFavorites } from "@/lib/travel-book/use-favorites"

export const TravelBookLink = ({ active = false }: { active?: boolean }) => {
  const t = useTranslations("travelBook")
  const { ids } = useFavorites()
  // Bumped by this tab's own changes only, so the badge does not pop on page load.
  const [pulse, setPulse] = useState(0)

  useEffect(() => {
    const onChange = () => setPulse((value) => value + 1)
    window.addEventListener(CHANGE_EVENT, onChange)
    return () => window.removeEventListener(CHANGE_EVENT, onChange)
  }, [])

  return (
    <Link
      href="/parcours"
      aria-label={t("nav", { count: ids.length })}
      aria-current={active ? "page" : undefined}
      className={cn(
        "hover:text-primary focus-visible:ring-primary text-ev-button inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-sm font-sans font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none sm:border sm:px-3",
        active
          ? "text-primary sm:border-primary"
          : "text-foreground sm:border-primary/40 sm:hover:border-primary"
      )}
    >
      <Route className="size-5 shrink-0" aria-hidden="true" />
      {/* Phones keep the icon only: the bar has no room for the logo and a label. */}
      <span className="hidden sm:inline">{t("title")}</span>
      {ids.length > 0 ? (
        <span
          key={pulse}
          aria-hidden="true"
          className={cn(
            "bg-primary text-primary-foreground -ml-1 min-w-5 rounded-full px-1.5 text-center font-mono text-xs leading-5 sm:ml-0",
            pulse > 0 && "motion-safe:animate-pel-badge-pop"
          )}
        >
          {ids.length}
        </span>
      ) : null}
    </Link>
  )
}
