"use client"

import { useTranslations } from "next-intl"
import { Eye } from "lucide-react"
import { cn } from "@/lib/utils"
import { useA11yPreferences } from "@/lib/a11y/use-a11y-preferences"

/** Admin sidebar shortcut: the same saved preference as the public "Accessibilité" panel. */
const ContrastToggle = () => {
  const t = useTranslations("a11y")
  const { preferences, update } = useA11yPreferences()
  const highContrast = preferences.contrast === "high"

  return (
    <button
      type="button"
      onClick={() => update({ contrast: highContrast ? "default" : "high" })}
      className={cn(
        "hover:text-primary text-ev-label inline-flex min-h-11 items-center gap-2 font-sans font-medium transition-colors",
        highContrast ? "text-primary" : "text-ed-bone"
      )}
      aria-pressed={highContrast}
    >
      <Eye className="size-4" aria-hidden="true" />
      {t("contrast")}
    </button>
  )
}

export { ContrastToggle }
