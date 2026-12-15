/** How the visitor travels: answered once, before the parcours shows its map. */
export const TRIP_PREFS_STORAGE_KEY = "pel:travel-book-trip"

export const NAV_APPS = ["google", "apple", "waze"] as const
export type NavApp = (typeof NAV_APPS)[number]

export type TripPrefs = {
  /** The day ends back at the start point (home, hotel…), not at the last stop. */
  returnToStart: boolean
  navApp: NavApp
}

export const DEFAULT_TRIP_PREFS: TripPrefs = { returnToStart: true, navApp: "google" }

const isNavApp = (value: unknown): value is NavApp =>
  typeof value === "string" && (NAV_APPS as readonly string[]).includes(value)

/** Reads the localStorage value; null (questions not answered yet) for missing or foreign data. */
export const parseTripPrefs = (raw: string | null): TripPrefs | null => {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
    const { returnToStart, navApp } = parsed as Record<string, unknown>
    if (typeof returnToStart !== "boolean" || !isNavApp(navApp)) return null
    return { returnToStart, navApp }
  } catch {
    return null
  }
}
