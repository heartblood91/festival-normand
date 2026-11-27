"use client"

import { useState, useEffect } from "react"
import { useTranslations } from "next-intl"
import { Eye } from "lucide-react"
import { cn } from "@/lib/utils"

const STORAGE_KEY = "pel-high-contrast"

const ContrastToggle = () => {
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
        "hover:text-primary text-ev-label inline-flex min-h-10 items-center gap-2 font-sans font-medium transition-colors",
        highContrast ? "text-primary" : "text-ed-bone"
      )}
      aria-pressed={highContrast}
    >
      <Eye className="size-4" aria-hidden="true" />
      <span>{t("contrast")}</span>
    </button>
  )
}

export { ContrastToggle }
