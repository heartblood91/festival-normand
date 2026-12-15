"use client"

import { useCallback, useSyncExternalStore } from "react"

/**
 * A value kept in this browser's localStorage, shared by every component that reads it.
 * `changeEvent` tells this tab's readers about a change (the storage event only reaches
 * other tabs). When storage refuses the value (private browsing, full quota), it is kept
 * for this page only.
 */
export const createLocalStore = <T>(
  key: string,
  parse: (raw: string | null) => T | null,
  changeEvent: string
) => {
  // useSyncExternalStore needs a stable snapshot: re-parse only when the raw value changes.
  let cachedRaw: string | null = null
  let cached: T | null = null
  let unsaved: { value: T | null } | null = null

  const getSnapshot = () => {
    if (unsaved) return unsaved.value
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(key)
    } catch {
      raw = null
    }
    if (raw !== cachedRaw) {
      cachedRaw = raw
      cached = parse(raw)
    }
    return cached
  }

  const subscribe = (onChange: () => void) => {
    window.addEventListener("storage", onChange)
    window.addEventListener(changeEvent, onChange)
    return () => {
      window.removeEventListener("storage", onChange)
      window.removeEventListener(changeEvent, onChange)
    }
  }

  return () => {
    const value = useSyncExternalStore(subscribe, getSnapshot, () => null)
    const setValue = useCallback((next: T | null) => {
      try {
        if (next === null) window.localStorage.removeItem(key)
        else window.localStorage.setItem(key, JSON.stringify(next))
        unsaved = null
      } catch {
        unsaved = { value: next }
      }
      window.dispatchEvent(new Event(changeEvent))
    }, [])
    return [value, setValue] as const
  }
}
