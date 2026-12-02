"use client"

import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { Grid3X3, Map } from "lucide-react"
import { useRouter } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { CHIP, CHIP_SELECTED } from "@/lib/ui/classes"
import { hasMapboxToken } from "@/lib/map/token"

const VIEWS = [
  { value: "grid", icon: Grid3X3 },
  { value: "map", icon: Map },
] as const

const ViewToggle = () => {
  const t = useTranslations()
  const router = useRouter()
  const searchParams = useSearchParams()
  const view = searchParams.get("view") ?? "grid"

  const toggleView = (newView: "grid" | "map") => {
    const params = new URLSearchParams(searchParams.toString())
    if (newView === "grid") {
      params.delete("view")
    } else {
      params.set("view", newView)
    }
    const qs = params.toString()
    router.push(`/evenements${qs ? `?${qs}` : ""}`)
  }

  // No token, no map: the grid is the only view.
  if (!hasMapboxToken()) return null

  return (
    <div className="flex gap-2">
      {VIEWS.map(({ value, icon: Icon }) => {
        const pressed = view === value
        return (
          <button
            key={value}
            type="button"
            onClick={() => toggleView(value)}
            className={cn(CHIP, "min-h-11 font-sans", pressed && CHIP_SELECTED)}
            aria-pressed={pressed}
          >
            <Icon className="size-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{t(`filters.${value}`)}</span>
          </button>
        )
      })}
    </div>
  )
}

export { ViewToggle }
