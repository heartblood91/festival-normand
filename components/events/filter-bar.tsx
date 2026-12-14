"use client"

import { useState, type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { ChevronDown, Accessibility, Ticket, SlidersHorizontal } from "lucide-react"
import { useRouter } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, CHIP_SELECTED, FIELD, FILTER_CHIP } from "@/lib/ui/classes"
import type { FilterTheme } from "@/lib/queries/themes"

type FilterCounts = {
  departments: Record<string, number>
  categories: Record<string, number>
  /** Events marked accessible with the other filters applied. */
  accessible?: number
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

type FilterBarProps = {
  nights: NightOption[]
  total?: number
  counts?: FilterCounts
  themes?: FilterTheme[]
  /** Events with a Pass Patrimoine page; undefined while the pass is switched off. */
  passCount?: number
  /** Controls shown at the end of the results line (near me, grid/map). */
  actions?: ReactNode
}

const LABEL_CLASS = "text-ed-bone text-ev-label font-sans font-medium"
// Every control of the bar is 44px high, chips included, so the row reads as one line.
const SELECT_CLASS = cn(FIELD, "min-h-11 appearance-none pr-10 md:text-ev-meta")

type FilterGroupProps = { id: string; label: string; children: ReactNode }

/** A visible label above a row of toggle buttons, named for screen readers too. */
const FilterGroup = ({ id, label, children }: FilterGroupProps) => (
  <div role="group" aria-labelledby={id} className="flex flex-col gap-1">
    <span id={id} className={LABEL_CLASS}>
      {label}
    </span>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
)

const FilterBar = ({
  nights,
  total = 0,
  counts,
  themes = [],
  passCount,
  actions,
}: FilterBarProps) => {
  const router = useRouter()
  const t = useTranslations()
  const searchParams = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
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
  const accessibleCount = counts?.accessible
  const showPmrFilter = accessibleCount === undefined || accessibleCount > 0 || pmrEnabled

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

  const handleDeptChange = (value: string) => {
    setSelectedDept(value)
    updateUrl(value, selectedCategory, selectedDates, pmrEnabled)
  }

  const handleCategoryChange = (value: string) => {
    setSelectedCategory(value)
    updateUrl(selectedDept, value, selectedDates, pmrEnabled)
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

  // Filters folded behind the « Filtres » button below lg.
  const panelCount =
    [selectedDept, selectedCategory, activeTheme].filter(Boolean).length +
    (pmrEnabled ? 1 : 0) +
    (passOnly ? 1 : 0)

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        {nights.length > 0 ? (
          <FilterGroup id="filter-nights" label={t("filters.nights")}>
            {nights.map((option) => {
              const pressed = selectedDates.includes(option.value)
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleDateToggle(option.value)}
                  className={cn(FILTER_CHIP, pressed && CHIP_SELECTED)}
                  aria-pressed={pressed}
                >
                  {option.short}
                  <span className="sr-only">, {option.long}</span>
                </button>
              )
            })}
          </FilterGroup>
        ) : null}

        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="programme-filters"
          onClick={() => setFiltersOpen((open) => !open)}
          className={cn(FILTER_CHIP, "lg:hidden")}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {t("filters.toggle", { count: panelCount })}
        </button>

        <div
          id="programme-filters"
          className={cn(
            "flex basis-full flex-wrap items-end gap-x-6 gap-y-4 lg:basis-auto",
            !filtersOpen && "max-lg:hidden"
          )}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="filter-dept" className={LABEL_CLASS}>
              {t("filters.department")}
            </label>
            <div className="relative">
              <select
                id="filter-dept"
                value={selectedDept}
                onChange={(event) => handleDeptChange(event.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">{t("filters.allDepartments")}</option>
                {DEPARTMENT_OPTIONS.map((option) => {
                  const count = counts?.departments[option.value.toUpperCase()] ?? 0
                  return (
                    <option
                      key={option.value}
                      value={option.value}
                      disabled={count === 0 && selectedDept !== option.value}
                    >
                      {t(`departments.${option.labelKey}`)} ({count})
                    </option>
                  )
                })}
              </select>
              <ChevronDown
                className="text-primary pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="filter-category" className={LABEL_CLASS}>
              {t("filters.category")}
            </label>
            <div className="relative">
              <select
                id="filter-category"
                value={selectedCategory}
                onChange={(event) => handleCategoryChange(event.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">{t("filters.allCategories")}</option>
                {CATEGORY_OPTIONS.map((option) => {
                  const count = counts?.categories[option.value.toUpperCase()] ?? 0
                  return (
                    <option
                      key={option.value}
                      value={option.value}
                      disabled={count === 0 && selectedCategory !== option.value}
                    >
                      {t(`categories.${option.labelKey}`)} ({count})
                    </option>
                  )
                })}
              </select>
              <ChevronDown
                className="text-primary pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>

          {showPmrFilter || showPassFilter ? (
            <FilterGroup id="filter-refine" label={t("filters.refine")}>
              {showPmrFilter ? (
                <button
                  type="button"
                  onClick={handlePmrToggle}
                  className={cn(FILTER_CHIP, pmrEnabled && CHIP_SELECTED)}
                  aria-pressed={pmrEnabled}
                >
                  <Accessibility className="size-4" aria-hidden="true" />
                  {t("filters.pmr")}
                  {accessibleCount !== undefined ? (
                    <span className="tabular-nums">({accessibleCount})</span>
                  ) : null}
                </button>
              ) : null}
              {showPassFilter ? (
                <button
                  type="button"
                  onClick={handlePassToggle}
                  className={cn(FILTER_CHIP, passOnly && CHIP_SELECTED)}
                  aria-pressed={passOnly}
                >
                  <Ticket className="size-4" aria-hidden="true" />
                  {t("filters.passPatrimoine")}
                  <span className="tabular-nums">({passCount})</span>
                </button>
              ) : null}
            </FilterGroup>
          ) : null}

          {themes.length > 0 && (
            <FilterGroup id="filter-themes" label={t("filters.themes")}>
              {themes.map((theme) => {
                const pressed = selectedTheme === theme.slug
                return (
                  <button
                    key={theme.slug}
                    type="button"
                    onClick={() => handleThemeToggle(theme.slug)}
                    aria-pressed={pressed}
                    className={cn(FILTER_CHIP, pressed && CHIP_SELECTED)}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: theme.color }}
                      aria-hidden="true"
                    />
                    {theme.name}
                    <span className="tabular-nums">({theme.count})</span>
                  </button>
                )
              })}
            </FilterGroup>
          )}
        </div>
      </div>

      <div className="border-primary/15 mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b pb-3">
        <div className="flex items-center gap-x-6">
          <p aria-live="polite" aria-atomic="true" className="text-ev-meta text-ed-bone font-sans">
            {t("filters.eventCount", { count: total })}
          </p>
          {hasActiveFilters ? (
            <button type="button" onClick={clearAll} className={BUTTON_QUIET}>
              {t("filters.clearAll")}
            </button>
          ) : null}
        </div>
        {actions ? <div className="flex items-center gap-3">{actions}</div> : null}
      </div>
    </div>
  )
}

export { FilterBar }
