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
      title={t("title")}
      className={cn(
        "hover:text-primary focus-visible:ring-primary/50 relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm transition-colors focus-visible:ring-2 focus-visible:outline-none",
        active ? "text-primary" : "text-foreground"
      )}
    >
      <Route className="size-5" aria-hidden="true" />
      {ids.length > 0 ? (
        <span
          key={pulse}
          aria-hidden="true"
          className={cn(
            "bg-primary text-primary-foreground absolute top-1 right-0.5 min-w-4 rounded-full px-1 text-center font-mono text-xs leading-4",
            pulse > 0 && "motion-safe:animate-pel-badge-pop"
          )}
        >
          {ids.length}
        </span>
      ) : null}
    </Link>
  )
}
