"use client"

import { createLocalStore } from "@/lib/storage/local-store"
import { TRIP_PREFS_STORAGE_KEY, parseTripPrefs } from "@/lib/travel-book/trip-prefs"

const useTripPrefsStore = createLocalStore(
  TRIP_PREFS_STORAGE_KEY,
  parseTripPrefs,
  "pel:travel-book-trip-change"
)

/** The visitor's travel answers; null until the setup questions are answered. */
export const useTripPrefs = () => {
  const [prefs, setPrefs] = useTripPrefsStore()
  return { prefs, setPrefs }
}
