"use client"

import { useTranslations } from "next-intl"
import { LayoutGrid, Map } from "lucide-react"
import { cn } from "@/lib/utils"
import { CHIP_SELECTED, FILTER_CHIP } from "@/lib/ui/classes"
import { useProgrammeUrl } from "@/components/events/use-programme-url"

const VIEWS = [
  { value: "grid", icon: LayoutGrid },
  { value: "map", icon: Map },
] as const

const ViewToggle = () => {
  const t = useTranslations()
  const { params, navigate } = useProgrammeUrl()
  const view = params.get("view") ?? "grid"

  const toggleView = (newView: "grid" | "map") => {
    const next = new URLSearchParams(params.toString())
    if (newView === "grid") next.delete("view")
    else next.set("view", newView)
    navigate(next)
  }

  // Labels stay visible on phones: two bare icons beside the location pin were a guess.
  return (
    <div
      role="group"
      aria-label={t("filters.view")}
      className="sm:border-primary/15 flex gap-2 sm:border-l sm:pl-3"
    >
      {VIEWS.map(({ value, icon: Icon }) => {
        const pressed = view === value
        return (
          <button
            key={value}
            type="button"
            onClick={() => toggleView(value)}
            className={cn(FILTER_CHIP, pressed && CHIP_SELECTED)}
            aria-pressed={pressed}
          >
            <Icon className="size-4" aria-hidden="true" />
            {t(`filters.${value}`)}
          </button>
        )
      })}
    </div>
  )
}

export { ViewToggle }
