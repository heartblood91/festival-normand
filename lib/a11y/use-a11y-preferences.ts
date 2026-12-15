"use client"

import { useCallback, useSyncExternalStore } from "react"
import {
  A11Y_STORAGE_KEY,
  DEFAULT_PREFERENCES,
  LEGACY_CONTRAST_KEY,
  applyPreferences,
  parsePreferences,
  readAppliedPreferences,
  serializePreferences,
  type A11yPreferences,
} from "@/lib/a11y/preferences"

const CHANGE_EVENT = "pel:a11y-change"

const readRaw = () => {
  try {
    return window.localStorage.getItem(A11Y_STORAGE_KEY)
  } catch {
    return null
  }
}

// useSyncExternalStore needs a stable snapshot: re-read only when the stored value changes.
let cachedRaw: string | null | undefined
let cached: A11yPreferences = DEFAULT_PREFERENCES

const getSnapshot = () => {
  const raw = readRaw()
  if (raw !== cachedRaw) {
    cachedRaw = raw
    // Nothing saved yet: the page shows what the pre-paint script picked from the device.
    cached = parsePreferences(raw) ?? readAppliedPreferences(document.documentElement)
  }
  return cached
}

const getServerSnapshot = () => DEFAULT_PREFERENCES

const subscribe = (onChange: () => void) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== A11Y_STORAGE_KEY) return
    // Another tab saved: show the same thing here.
    applyPreferences(
      document.documentElement,
      parsePreferences(event.newValue) ?? DEFAULT_PREFERENCES
    )
    onChange()
  }
  window.addEventListener("storage", onStorage)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

export const saveA11yPreferences = (preferences: A11yPreferences) => {
  applyPreferences(document.documentElement, preferences)
  // A saved choice replaces what was detected on the device.
  document.documentElement.removeAttribute("data-a11y-detected")
  try {
    window.localStorage.setItem(A11Y_STORAGE_KEY, serializePreferences(preferences))
    window.localStorage.removeItem(LEGACY_CONTRAST_KEY)
  } catch {
    // Private mode or full storage: the choice still applies to this page, read back from it.
    cachedRaw = undefined
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** The visitor's display preferences and a setter that applies and saves them at once. */
export const useA11yPreferences = () => {
  const preferences = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const update = useCallback(
    (change: Partial<A11yPreferences>) => saveA11yPreferences({ ...getSnapshot(), ...change }),
    []
  )
  return { preferences, update }
}

// The panel lives in the header; the mobile menu opens it too.
let panelOpen = false
const panelListeners = new Set<() => void>()

export const setA11yPanelOpen = (open: boolean) => {
  panelOpen = open
  for (const listener of panelListeners) listener()
}

const subscribePanel = (listener: () => void) => {
  panelListeners.add(listener)
  return () => {
    panelListeners.delete(listener)
  }
}

export const useA11yPanelOpen = () =>
  useSyncExternalStore(
    subscribePanel,
    () => panelOpen,
    () => false
  )
