"use client"

import { useState, useEffect } from "react"
import { useTranslations } from "next-intl"
import { Eye } from "lucide-react"
import { cn } from "@/lib/utils"

const STORAGE_KEY = "pel-high-contrast"

type ContrastToggleProps = {
  /** Icon-only, 44px square: the header bar from lg. The name stays "Contraste". */
  compact?: boolean
}

const ContrastToggle = ({ compact = false }: ContrastToggleProps) => {
  const t = useTranslations("a11y")
  const [highContrast, setHighContrast] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === "true") {
      setHighContrast(true)
      document.documentElement.classList.add("high-contrast")
    }
  }, [])

  const toggle = () => {
    const next = !highContrast
    setHighContrast(next)
    localStorage.setItem(STORAGE_KEY, String(next))
    document.documentElement.classList.toggle("high-contrast", next)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "hover:text-primary text-ev-label inline-flex items-center font-sans font-medium transition-colors",
        compact ? "size-11 justify-center" : "min-h-10 gap-2",
        highContrast ? "text-primary" : compact ? "text-foreground" : "text-ed-bone"
      )}
      aria-pressed={highContrast}
      title={compact ? t("contrast") : undefined}
    >
      <Eye className={compact ? "size-5" : "size-4"} aria-hidden="true" />
      <span className={compact ? "sr-only" : undefined}>{t("contrast")}</span>
    </button>
  )
}

export { ContrastToggle }
