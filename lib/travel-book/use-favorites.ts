"use client"

import { useCallback, useSyncExternalStore } from "react"
import {
  FAVORITES_STORAGE_KEY,
  STOP_DAYS_STORAGE_KEY,
  mergeStops,
  parseFavorites,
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

const readRaw = (key: string) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const getSnapshot = () => {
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

const store = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing or full storage: the selection simply is not kept.
  }
}

const write = (ids: string[], days: StopDays) => {
  // Days of removed stops are dropped so the map does not grow forever.
  store(
    STOP_DAYS_STORAGE_KEY,
    Object.fromEntries(ids.filter((id) => days[id]).map((id) => [id, days[id]]))
  )
  store(FAVORITES_STORAGE_KEY, ids)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export type ToggleResult = { outcome: StopOutcome; count: number }

/** Stops of "Mon parcours", kept in this browser only (no account, no server copy). */
export const useFavorites = () => {
  const { ids, days } = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SNAPSHOT)

  /** `day` comes from stopDay(event.dateStart); it drives the per-day limit. */
  const toggle = useCallback((id: string, day: string | null): ToggleResult => {
    const result = toggleStop(getSnapshot().ids, getSnapshot().days, id, day)
    if (result.outcome === "added" || result.outcome === "removed") write(result.ids, result.days)
    return { outcome: result.outcome, count: result.ids.length }
  }, [])

  const addMany = useCallback((incoming: IncomingStop[]): MergeResult => {
    const result = mergeStops(getSnapshot().ids, getSnapshot().days, incoming)
    if (result.added > 0) write(result.ids, result.days)
    return result
  }, [])

  /** Records the days of loaded stops, for stops saved before days were stored. */
  const rememberDays = useCallback((stops: IncomingStop[]) => {
    const current = getSnapshot()
    const missing = stops.flatMap((stop) =>
      stop.day && current.days[stop.id] !== stop.day ? [[stop.id, stop.day] as const] : []
    )
    if (missing.length === 0) return
    write(current.ids, { ...current.days, ...Object.fromEntries(missing) })
  }, [])

  return { ids, days, toggle, addMany, rememberDays }
}
