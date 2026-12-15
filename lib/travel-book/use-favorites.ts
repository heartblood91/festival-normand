"use client"

import { useCallback, useSyncExternalStore } from "react"
import {
  FAVORITES_STORAGE_KEY,
  STOP_DAYS_STORAGE_KEY,
  mergeStops,
  parseFavorites,
  refusal,
  parseStopDays,
  toggleStop,
  type IncomingStop,
  type MergeResult,
  type StopDays,
  type StopOutcome,
} from "@/lib/travel-book/favorites"

export const CHANGE_EVENT = "pel:travel-book-change"
const EMPTY: string[] = []

type Snapshot = { ids: string[]; days: StopDays }
const EMPTY_SNAPSHOT: Snapshot = { ids: EMPTY, days: {} }

// useSyncExternalStore needs a stable snapshot: re-parse only when a raw value changes.
let cachedRaw: [string | null, string | null] = [null, null]
let cached: Snapshot = EMPTY_SNAPSHOT
// Set when storage refuses a write (private browsing, full quota, blocked site data): the
// parcours then lives in this page's memory until the next full load.
let unsaved: Snapshot | null = null

const readRaw = (key: string) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const getSnapshot = () => {
  if (unsaved) return unsaved
  const raw = readRaw(FAVORITES_STORAGE_KEY)
  const rawDays = readRaw(STOP_DAYS_STORAGE_KEY)
  if (raw !== cachedRaw[0] || rawDays !== cachedRaw[1]) {
    cachedRaw = [raw, rawDays]
    cached = { ids: parseFavorites(raw), days: parseStopDays(rawDays) }
  }
  return cached
}

const subscribe = (onChange: () => void) => {
  // "storage" keeps other tabs in sync; the custom event covers this tab.
  window.addEventListener("storage", onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/** Saves the parcours; false when the browser refused and only this page keeps it. */
const write = (ids: string[], days: StopDays): boolean => {
  // Days of removed stops are dropped so the map does not grow forever.
  const keptDays = Object.fromEntries(ids.filter((id) => days[id]).map((id) => [id, days[id]]))
  let persisted = true
  try {
    window.localStorage.setItem(STOP_DAYS_STORAGE_KEY, JSON.stringify(keptDays))
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(ids))
    // Read back: some browsers drop writes silently once the quota is reached.
    persisted = window.localStorage.getItem(FAVORITES_STORAGE_KEY) === JSON.stringify(ids)
  } catch {
    persisted = false
  }
  unsaved = persisted ? null : { ids, days: keptDays }
  window.dispatchEvent(new Event(CHANGE_EVENT))
  return persisted
}

export type ToggleResult = {
  outcome: StopOutcome
  count: number
  /** False when the browser refused to keep the change beyond this page. */
  persisted: boolean
}

export type DayChange = { outcome: "moved" | "dayFull"; persisted: boolean }

/** Stops of "Mon parcours", kept in this browser only (no account, no server copy). */
export const useFavorites = () => {
  const { ids, days } = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SNAPSHOT)

  /** `day` comes from stopDay(event.dateStart); it drives the per-day limit. */
  const toggle = useCallback((id: string, day: string | null): ToggleResult => {
    const result = toggleStop(getSnapshot().ids, getSnapshot().days, id, day)
    const changed = result.outcome === "added" || result.outcome === "removed"
    const persisted = changed ? write(result.ids, result.days) : unsaved === null
    return { outcome: result.outcome, count: result.ids.length, persisted }
  }, [])

  const addMany = useCallback((incoming: IncomingStop[]): MergeResult & { persisted: boolean } => {
    const result = mergeStops(getSnapshot().ids, getSnapshot().days, incoming)
    const persisted = result.added > 0 ? write(result.ids, result.days) : unsaved === null
    return { ...result, persisted }
  }, [])

  /** Removes several stops at once, such as the ones no longer published. */
  const removeMany = useCallback((removed: string[]) => {
    const current = getSnapshot()
    const ids = current.ids.filter((id) => !removed.includes(id))
    if (ids.length === current.ids.length) return unsaved === null
    return write(ids, current.days)
  }, [])

  /** Moves a stop to another day of its dates, within the per-day limit. */
  const setDay = useCallback((id: string, day: string): DayChange => {
    const current = getSnapshot()
    const others = current.ids.filter((other) => other !== id)
    if (refusal(others, current.days, day) === "dayFull") {
      return { outcome: "dayFull", persisted: unsaved === null }
    }
    return { outcome: "moved", persisted: write(current.ids, { ...current.days, [id]: day }) }
  }, [])

  /** Records the visit day of loaded stops when none is stored or it no longer fits. */
  const rememberDays = useCallback((stops: IncomingStop[]) => {
    const current = getSnapshot()
    const missing = stops.flatMap((stop) =>
      stop.day && current.days[stop.id] !== stop.day ? [[stop.id, stop.day] as const] : []
    )
    if (missing.length === 0) return
    write(current.ids, { ...current.days, ...Object.fromEntries(missing) })
  }, [])

  return { ids, days, toggle, addMany, removeMany, setDay, rememberDays }
}
