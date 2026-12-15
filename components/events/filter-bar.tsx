"use client"

import { useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { ChevronDown, Accessibility, Ticket, SlidersHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  readNearby,
  readProgrammeFilters,
  readProgrammeSearch,
  toggleNight,
  withoutProgrammeFilters,
  withProgrammeFilters,
  type ProgrammeFilters,
} from "@/lib/festival/programme-url"
import { useProgrammeUrl } from "@/components/events/use-programme-url"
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
  /** « Ven 21 mai »: the visible text is the whole accessible name. */
  label: string
  /** No published event that night yet. */
  upcoming?: boolean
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
  const t = useTranslations()
  const { params, navigate } = useProgrammeUrl()
  // Only the folding panel is local state: every filter is read from the URL.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filters = readProgrammeFilters(params)
  const search = readProgrammeSearch(params)
  const nearby = readNearby(params)
  const passOnly = passCount !== undefined && filters.pass
  // Never offer a filter that would empty the list.
  const showPassFilter = passCount !== undefined && (passCount > 0 || passOnly)
  const accessibleCount = counts?.accessible
  const showPmrFilter = accessibleCount === undefined || accessibleCount > 0 || filters.accessible

  const update = (patch: Partial<ProgrammeFilters>) => navigate(withProgrammeFilters(params, patch))

  const handleDateToggle = (value: string) =>
    update({
      dates: toggleNight(
        filters.dates,
        value,
        nights.map((night) => night.value)
      ),
    })

  const activeTheme = themes.find((theme) => theme.slug === filters.theme)

  const hasActiveFilters = Boolean(
    filters.dept ||
    filters.category ||
    filters.dates.length > 0 ||
    filters.accessible ||
    activeTheme ||
    passOnly
  )
  // The clear button says exactly what it clears; the search alone has its own button.
  const clearScope = hasActiveFilters ? (search ? "both" : "filters") : null

  // Filters folded behind the « Filtres » button below lg.
  const panelCount =
    [filters.dept, filters.category, activeTheme].filter(Boolean).length +
    (filters.accessible ? 1 : 0) +
    (passOnly ? 1 : 0)

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        {nights.length > 0 ? (
          <FilterGroup id="filter-nights" label={t("filters.nights")}>
            {nights.map((option) => {
              const pressed = filters.dates.includes(option.value)
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleDateToggle(option.value)}
                  className={cn(FILTER_CHIP, pressed && CHIP_SELECTED)}
                  aria-pressed={pressed}
                >
                  {option.label}
                  {option.upcoming ? (
                    <span className="text-ed-mute">· {t("filters.nightUpcoming")}</span>
                  ) : null}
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
                value={filters.dept}
                onChange={(event) => update({ dept: event.target.value })}
                className={SELECT_CLASS}
              >
                <option value="">{t("filters.allDepartments")}</option>
                {DEPARTMENT_OPTIONS.map((option) => {
                  const count = counts?.departments[option.value.toUpperCase()] ?? 0
                  return (
                    <option
                      key={option.value}
                      value={option.value}
                      disabled={count === 0 && filters.dept !== option.value}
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
                value={filters.category}
                onChange={(event) => update({ category: event.target.value })}
                className={SELECT_CLASS}
              >
                <option value="">{t("filters.allCategories")}</option>
                {CATEGORY_OPTIONS.map((option) => {
                  const count = counts?.categories[option.value.toUpperCase()] ?? 0
                  return (
                    <option
                      key={option.value}
                      value={option.value}
                      disabled={count === 0 && filters.category !== option.value}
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
                  onClick={() => update({ accessible: !filters.accessible })}
                  className={cn(FILTER_CHIP, filters.accessible && CHIP_SELECTED)}
                  aria-pressed={filters.accessible}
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
                  onClick={() => update({ pass: !passOnly })}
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
                const pressed = filters.theme === theme.slug
                return (
                  <button
                    key={theme.slug}
                    type="button"
                    onClick={() => update({ theme: pressed ? "" : theme.slug })}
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
            {nearby.active ? (
              <span className="text-ed-mute">
                {", "}
                {nearby.place
                  ? t("filters.sortedNearPlace", { place: nearby.place })
                  : t("filters.sortedNearMe")}
              </span>
            ) : null}
          </p>
          {clearScope ? (
            <button
              type="button"
              onClick={() => navigate(withoutProgrammeFilters(params))}
              className={BUTTON_QUIET}
            >
              {t("filters.clear", { scope: clearScope })}
            </button>
          ) : null}
        </div>
        {/* Sort and view: apart from the filters, the nearby panel anchors here on phones. */}
        {actions ? (
          <div className="relative flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export { FilterBar }
