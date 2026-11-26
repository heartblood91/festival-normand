"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { ChevronDown, Accessibility, Ticket, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { FilterTheme } from "@/lib/queries/themes"

type FilterCounts = {
  departments: Record<string, number>
  categories: Record<string, number>
}

/** One chip per night of the current edition, labels formatted server-side. */
export type NightOption = {
  value: string
  short: string
  long: string
}

const CATEGORY_OPTIONS = [
  { value: "illuminations", labelKey: "ILLUMINATIONS" },
  { value: "expositions", labelKey: "EXPOSITIONS" },
  { value: "animations", labelKey: "ANIMATIONS" },
  { value: "visites", labelKey: "VISITES" },
]

const DEPARTMENT_OPTIONS = [
  { value: "calvados", labelKey: "CALVADOS" },
  { value: "eure", labelKey: "EURE" },
  { value: "manche", labelKey: "MANCHE" },
  { value: "orne", labelKey: "ORNE" },
  { value: "seine_maritime", labelKey: "SEINE_MARITIME" },
]

type DropdownState = "dept" | "category" | null

type FilterBarProps = {
  nights: NightOption[]
  total?: number
  counts?: FilterCounts
  themes?: FilterTheme[]
  /** Events with a Pass Patrimoine page; undefined while the pass is switched off. */
  passCount?: number
}

const FilterBar = ({ nights, total = 0, counts, themes = [], passCount }: FilterBarProps) => {
  const router = useRouter()
  const t = useTranslations()
  const searchParams = useSearchParams()
  const [openDropdown, setOpenDropdown] = useState<DropdownState>(null)
  const [selectedDept, setSelectedDept] = useState(searchParams.get("dept") ?? "")
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") ?? "")
  const [selectedDates, setSelectedDates] = useState<string[]>(
    (searchParams.get("date") ?? "").split(",").filter(Boolean)
  )
  const [pmrEnabled, setPmrEnabled] = useState(searchParams.get("accessible") === "true")
  const [selectedTheme, setSelectedTheme] = useState(searchParams.get("theme") ?? "")
  const [passOnly, setPassOnly] = useState(
    passCount !== undefined && searchParams.get("pass") === "true"
  )
  // Never offer a filter that would empty the list.
  const showPassFilter = passCount !== undefined && (passCount > 0 || passOnly)

  const deptRef = useRef<HTMLDivElement>(null)
  const categoryRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (deptRef.current && !deptRef.current.contains(e.target as Node)) {
        if (openDropdown === "dept") setOpenDropdown(null)
      }
      if (categoryRef.current && !categoryRef.current.contains(e.target as Node)) {
        if (openDropdown === "category") setOpenDropdown(null)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [openDropdown])

  const updateUrl = (
    dept?: string,
    category?: string,
    dates?: string[],
    pmr?: boolean,
    theme = selectedTheme
  ) => {
    const params = new URLSearchParams(searchParams.toString())

    if (dept) {
      params.set("dept", dept)
    } else {
      params.delete("dept")
    }

    if (category) {
      params.set("category", category)
    } else {
      params.delete("category")
    }

    if (dates && dates.length > 0) {
      params.set("date", dates.join(","))
    } else {
      params.delete("date")
    }

    if (pmr) {
      params.set("accessible", "true")
    } else {
      params.delete("accessible")
    }

    if (theme) {
      params.set("theme", theme)
    } else {
      params.delete("theme")
    }

    params.delete("page")

    const qs = params.toString()
    router.push(`/evenements${qs ? `?${qs}` : ""}`)
  }

  const handleDeptSelect = (value: string) => {
    const newDept = selectedDept === value ? "" : value
    setSelectedDept(newDept)
    setOpenDropdown(null)
    updateUrl(newDept, selectedCategory, selectedDates, pmrEnabled)
  }

  const handleCategorySelect = (value: string) => {
    const newCategory = selectedCategory === value ? "" : value
    setSelectedCategory(newCategory)
    setOpenDropdown(null)
    updateUrl(selectedDept, newCategory, selectedDates, pmrEnabled)
  }

  // Several nights can be combined; the URL keeps them in night order.
  const handleDateToggle = (value: string) => {
    const toggled = selectedDates.includes(value)
      ? selectedDates.filter((d) => d !== value)
      : [...selectedDates, value]
    const newDates = nights.map((night) => night.value).filter((code) => toggled.includes(code))
    setSelectedDates(newDates)
    updateUrl(selectedDept, selectedCategory, newDates, pmrEnabled)
  }

  const handlePmrToggle = () => {
    const newPmr = !pmrEnabled
    setPmrEnabled(newPmr)
    updateUrl(selectedDept, selectedCategory, selectedDates, newPmr)
  }

  const handleThemeToggle = (slug: string) => {
    const newTheme = selectedTheme === slug ? "" : slug
    setSelectedTheme(newTheme)
    updateUrl(selectedDept, selectedCategory, selectedDates, pmrEnabled, newTheme)
  }

  const handlePassToggle = () => {
    const params = new URLSearchParams(searchParams.toString())
    if (passOnly) {
      params.delete("pass")
    } else {
      params.set("pass", "true")
    }
    params.delete("page")
    setPassOnly(!passOnly)
    router.push(`/evenements?${params}`)
  }

  const clearAll = () => {
    const params = new URLSearchParams()
    // Clearing filters keeps the search and the edition being browsed.
    for (const key of ["search", "edition"]) {
      const value = searchParams.get(key)
      if (value) params.set(key, value)
    }
    const qs = params.toString()
    router.push(`/evenements${qs ? `?${qs}` : ""}`)
    setSelectedDept("")
    setSelectedCategory("")
    setSelectedDates([])
    setPmrEnabled(false)
    setSelectedTheme("")
    setPassOnly(false)
  }

  const activeTheme = themes.find((theme) => theme.slug === selectedTheme)

  const hasActiveFilters =
    selectedDept ||
    selectedCategory ||
    selectedDates.length > 0 ||
    pmrEnabled ||
    activeTheme ||
    passOnly

  const getFilterLabel = (type: string, value: string): string => {
    switch (type) {
      case "dept":
        return t(
          `departments.${DEPARTMENT_OPTIONS.find((d) => d.value === value)?.labelKey || "CALVADOS"}`
        )
      case "category":
        return t(
          `categories.${CATEGORY_OPTIONS.find((c) => c.value === value)?.labelKey || "ILLUMINATIONS"}`
        )
      case "date":
        return nights.find((night) => night.value === value)?.long ?? value
      default:
        return value
    }
  }

  const activeFilters: { key: string; label: string; type: string }[] = []

  if (selectedDept) {
    activeFilters.push({
      key: "dept",
      label: getFilterLabel("dept", selectedDept),
      type: "dept",
    })
  }

  if (selectedCategory) {
    activeFilters.push({
      key: "category",
      label: getFilterLabel("category", selectedCategory),
      type: "category",
    })
  }

  selectedDates.forEach((date) => {
    activeFilters.push({
      key: `date-${date}`,
      label: getFilterLabel("date", date),
      type: "date",
    })
  })

  if (activeTheme) {
    activeFilters.push({ key: "theme", label: activeTheme.name, type: "theme" })
  }

  if (pmrEnabled) {
    activeFilters.push({
      key: "accessible",
      label: t("filters.pmr"),
      type: "accessible",
    })
  }

  if (passOnly) {
    activeFilters.push({ key: "pass", label: t("filters.passPatrimoine"), type: "pass" })
  }

  const removeFilter = (type: string, value?: string) => {
    if (type === "dept") {
      handleDeptSelect(selectedDept)
    } else if (type === "category") {
      handleCategorySelect(selectedCategory)
    } else if (type === "date" && value) {
      handleDateToggle(value)
    } else if (type === "accessible") {
      handlePmrToggle()
    } else if (type === "theme") {
      handleThemeToggle(selectedTheme)
    } else if (type === "pass") {
      handlePassToggle()
    }
  }

  return (
    <div className="space-y-4">
      {/* Filter controls */}
      <div className="from-background/95 via-background/90 to-background/80 sticky top-(--header-offset) z-40 -mx-4 -mb-4 bg-gradient-to-b px-4 py-4 backdrop-blur-lg md:rounded-lg md:border md:border-white/10 md:bg-white/5 md:p-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Department dropdown */}
          <div ref={deptRef} className="relative">
            <button
              onClick={() => setOpenDropdown(openDropdown === "dept" ? null : "dept")}
              className={cn(
                "focus:ring-primary/50 flex min-h-11 min-w-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:ring-2 focus:outline-none",
                selectedDept
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground border-white/10 bg-white/5 hover:bg-white/10"
              )}
              aria-label={t("filters.department")}
              aria-expanded={openDropdown === "dept"}
              aria-haspopup="listbox"
            >
              <span className="truncate">
                {selectedDept
                  ? t(
                      `departments.${
                        DEPARTMENT_OPTIONS.find((d) => d.value === selectedDept)?.labelKey ||
                        "CALVADOS"
                      }`
                    )
                  : t("filters.department")}
              </span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 transition-transform",
                  openDropdown === "dept" && "rotate-180"
                )}
              />
            </button>

            {openDropdown === "dept" && (
              <div
                className="bg-background/95 absolute top-full left-0 z-50 mt-2 w-48 origin-top-left rounded-lg border border-white/10 shadow-lg backdrop-blur-xl"
                role="listbox"
              >
                {DEPARTMENT_OPTIONS.map((option) => {
                  const count = counts?.departments[option.value.toUpperCase()] ?? 0
                  const hasResults = count > 0

                  return (
                    <button
                      key={option.value}
                      onClick={() => handleDeptSelect(option.value)}
                      role="option"
                      aria-selected={selectedDept === option.value}
                      className={cn(
                        "w-full px-4 py-2.5 text-left text-sm transition-colors hover:bg-white/10 focus:bg-white/10 focus:outline-none",
                        !hasResults && "opacity-50",
                        selectedDept === option.value && "bg-primary/10 text-primary"
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span>{t(`departments.${option.labelKey}`)}</span>
                        <span className="text-muted-foreground text-xs font-medium">({count})</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Category dropdown */}
          <div ref={categoryRef} className="relative">
            <button
              onClick={() => setOpenDropdown(openDropdown === "category" ? null : "category")}
              className={cn(
                "focus:ring-primary/50 flex min-h-11 min-w-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:ring-2 focus:outline-none",
                selectedCategory
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground border-white/10 bg-white/5 hover:bg-white/10"
              )}
              aria-label={t("filters.category")}
              aria-expanded={openDropdown === "category"}
              aria-haspopup="listbox"
            >
              <span className="truncate">
                {selectedCategory
                  ? t(
                      `categories.${
                        CATEGORY_OPTIONS.find((c) => c.value === selectedCategory)?.labelKey ||
                        "ILLUMINATIONS"
                      }`
                    )
                  : t("filters.category")}
              </span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 transition-transform",
                  openDropdown === "category" && "rotate-180"
                )}
              />
            </button>

            {openDropdown === "category" && (
              <div
                className="bg-background/95 absolute top-full left-0 z-50 mt-2 w-48 origin-top-left rounded-lg border border-white/10 shadow-lg backdrop-blur-xl"
                role="listbox"
              >
                {CATEGORY_OPTIONS.map((option) => {
                  const count = counts?.categories[option.value.toUpperCase()] ?? 0
                  const hasResults = count > 0

                  return (
                    <button
                      key={option.value}
                      onClick={() => handleCategorySelect(option.value)}
                      role="option"
                      aria-selected={selectedCategory === option.value}
                      className={cn(
                        "w-full px-4 py-2.5 text-left text-sm transition-colors hover:bg-white/10 focus:bg-white/10 focus:outline-none",
                        !hasResults && "opacity-50",
                        selectedCategory === option.value && "bg-primary/10 text-primary"
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span>{t(`categories.${option.labelKey}`)}</span>
                        <span className="text-muted-foreground text-xs font-medium">({count})</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Date chips */}
          <div className="flex gap-2 sm:flex-wrap">
            {nights.map((option) => (
              <button
                key={option.value}
                onClick={() => handleDateToggle(option.value)}
                className={cn(
                  "focus:ring-primary/50 min-h-11 min-w-11 rounded-full border px-3 py-2 text-xs font-medium transition-colors focus:ring-2 focus:outline-none sm:text-sm",
                  selectedDates.includes(option.value)
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground border-white/10 bg-white/5 hover:bg-white/10"
                )}
                aria-pressed={selectedDates.includes(option.value)}
              >
                {option.short}
                <span className="sr-only">, {option.long}</span>
              </button>
            ))}
          </div>

          {/* PMR toggle */}
          <button
            onClick={handlePmrToggle}
            className={cn(
              "focus:ring-primary/50 flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border px-3 py-2 transition-colors focus:ring-2 focus:outline-none",
              pmrEnabled
                ? "border-primary/30 bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground border-white/10 bg-white/5 hover:bg-white/10"
            )}
            title={t("filters.pmr")}
            aria-pressed={pmrEnabled}
            aria-label={t("filters.pmr")}
          >
            <Accessibility className="size-4" />
            <span className="sr-only">{t("filters.pmr")}</span>
          </button>

          {showPassFilter && (
            <button
              onClick={handlePassToggle}
              className={cn(
                "focus:ring-primary/50 flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus:ring-2 focus:outline-none sm:text-sm",
                passOnly
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground border-white/10 bg-white/5 hover:bg-white/10"
              )}
              aria-pressed={passOnly}
            >
              <Ticket className="size-4" aria-hidden="true" />
              {t("filters.passPatrimoine")}
              <span className="text-muted-foreground text-xs">({passCount})</span>
            </button>
          )}

          {/* Result counter */}
          <div
            className="text-muted-foreground ml-auto text-xs font-medium sm:text-sm"
            aria-live="polite"
            aria-atomic="true"
          >
            {t("filters.eventCount", { count: total })}
          </div>
        </div>

        {themes.length > 0 && (
          <div
            role="group"
            aria-label={t("filters.themes")}
            className="mt-3 flex flex-wrap items-center gap-2"
          >
            {themes.map((theme) => {
              const pressed = selectedTheme === theme.slug
              return (
                <button
                  key={theme.slug}
                  onClick={() => handleThemeToggle(theme.slug)}
                  aria-pressed={pressed}
                  className={cn(
                    "focus:ring-primary/50 flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition-colors focus:ring-2 focus:outline-none sm:text-sm",
                    pressed
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground border-white/10 bg-white/5 hover:bg-white/10"
                  )}
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: theme.color }}
                    aria-hidden="true"
                  />
                  {theme.name}
                  <span className="text-muted-foreground text-xs">({theme.count})</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Active filters chips */}
        {hasActiveFilters && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                onClick={() => removeFilter(filter.type, filter.key.split("-")[1])}
                className="border-primary/20 bg-primary/10 text-primary hover:bg-primary/20 focus:ring-primary/50 flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus:ring-2 focus:outline-none sm:text-sm"
                aria-label={t("filters.removeFilter", { filter: filter.label })}
              >
                {filter.label}
                <X className="size-3" aria-hidden="true" />
              </button>
            ))}
            <button
              onClick={clearAll}
              className="text-muted-foreground hover:text-foreground focus:ring-primary/50 min-h-11 rounded-sm text-xs underline-offset-2 hover:underline focus:ring-2 focus:outline-none sm:text-sm"
              aria-label={t("filters.clearAll")}
            >
              {t("filters.clearAll")}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export { FilterBar }
