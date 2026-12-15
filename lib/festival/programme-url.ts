import { cleanPlaceLabel } from "@/lib/geo/place-search"

/**
 * The programme's filters live in its URL only: Back, Forward, a shared link and the
 * controls must all agree, so the controls read them from here instead of keeping a copy.
 */
export type ProgrammeFilters = {
  dept: string
  category: string
  /** Night codes, in the order of the URL. */
  dates: string[]
  accessible: boolean
  theme: string
  pass: boolean
}

type ParamsSource = { get: (key: string) => string | null; toString: () => string }

export const readProgrammeFilters = (params: ParamsSource): ProgrammeFilters => ({
  dept: params.get("dept") ?? "",
  category: params.get("category") ?? "",
  dates: (params.get("date") ?? "").split(",").filter(Boolean),
  accessible: params.get("accessible") === "true",
  theme: params.get("theme") ?? "",
  pass: params.get("pass") === "true",
})

export const readProgrammeSearch = (params: ParamsSource) => params.get("search")?.trim() ?? ""

/** The distance sort: on when the URL has a position, around a named town or the device. */
export const readNearby = (params: ParamsSource) => ({
  active: Boolean(params.get("lat") && params.get("lng")),
  place: cleanPlaceLabel(params.get("near")),
})

const setOrDelete = (params: URLSearchParams, key: string, value: string) => {
  if (value) params.set(key, value)
  else params.delete(key)
}

/** The same URL with some filters changed; any change starts again from page 1. */
export const withProgrammeFilters = (
  current: ParamsSource,
  patch: Partial<ProgrammeFilters>
): URLSearchParams => {
  const params = new URLSearchParams(current.toString())
  const next = { ...readProgrammeFilters(current), ...patch }
  setOrDelete(params, "dept", next.dept)
  setOrDelete(params, "category", next.category)
  setOrDelete(params, "date", next.dates.join(","))
  setOrDelete(params, "accessible", next.accessible ? "true" : "")
  setOrDelete(params, "theme", next.theme)
  setOrDelete(params, "pass", next.pass ? "true" : "")
  params.delete("page")
  return params
}

/** The same URL with another text search (or none). */
export const withProgrammeSearch = (current: ParamsSource, search: string): URLSearchParams => {
  const params = new URLSearchParams(current.toString())
  setOrDelete(params, "search", search.trim())
  params.delete("page")
  return params
}

const FILTER_KEYS = ["dept", "category", "date", "accessible", "theme", "pass", "search", "page"]

/**
 * Clears every filter and the text search. The edition browsed, the view (grid or map)
 * and the distance sort are not filters: they stay.
 */
export const withoutProgrammeFilters = (current: ParamsSource): URLSearchParams => {
  const params = new URLSearchParams(current.toString())
  for (const key of FILTER_KEYS) params.delete(key)
  return params
}

/** Night codes toggled in or out, kept in the order of the edition's nights. */
export const toggleNight = (selected: string[], code: string, nightOrder: string[]) => {
  const toggled = selected.includes(code)
    ? selected.filter((value) => value !== code)
    : [...selected, code]
  return nightOrder.filter((value) => toggled.includes(value))
}

export const programmeHref = (params: URLSearchParams) => {
  const query = params.toString()
  return `/evenements${query ? `?${query}` : ""}`
}
