"use client"

import { useCallback, useSyncExternalStore } from "react"
import {
  START_POINT_STORAGE_KEY,
  parseStartPoint,
  type StartPoint,
} from "@/lib/travel-book/start-point"

// Separate from the stops' change event: the header badge must not pulse for a start point.
const START_CHANGE_EVENT = "pel:travel-book-start-change"

// useSyncExternalStore needs a stable snapshot: re-parse only when the raw value changes.
let cachedRaw: string | null = null
let cached: StartPoint | null = null
// Set when storage refuses the value (private browsing, full quota): kept for this page only.
let unsaved: { point: StartPoint | null } | null = null

const getSnapshot = () => {
  if (unsaved) return unsaved.point
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(START_POINT_STORAGE_KEY)
  } catch {
    raw = null
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw
    cached = parseStartPoint(raw)
  }
  return cached
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange)
  window.addEventListener(START_CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(START_CHANGE_EVENT, onChange)
  }
}

/** The parcours' start point, kept in this browser only: it never reaches the server. */
export const useStartPoint = () => {
  const start = useSyncExternalStore(subscribe, getSnapshot, () => null)

  const setStart = useCallback((point: StartPoint | null) => {
    try {
      if (point) window.localStorage.setItem(START_POINT_STORAGE_KEY, JSON.stringify(point))
      else window.localStorage.removeItem(START_POINT_STORAGE_KEY)
      unsaved = null
    } catch {
      unsaved = { point }
    }
    window.dispatchEvent(new Event(START_CHANGE_EVENT))
  }, [])

  return { start, setStart }
}
