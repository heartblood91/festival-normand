// Client side of the anonymous geolocation diagnostics (see app/api/geo-report).
// Nothing here may carry a position: only where the visitor asked, and what happened.

export const GEO_REPORT_PATH = "/api/geo-report"

export const GEO_SOURCES = ["nearby", "start", "getting-there", "map"] as const
export const GEO_OUTCOMES = [
  "ok",
  "ok-retry",
  "denied",
  "unavailable",
  "timeout",
  "unsupported",
  "error",
] as const
export const GEO_PERMISSIONS = ["granted", "prompt", "denied", "unknown"] as const

export type GeoSource = (typeof GEO_SOURCES)[number]
export type GeoOutcome = (typeof GEO_OUTCOMES)[number]
export type GeoPermission = (typeof GEO_PERMISSIONS)[number]

export type GeoReport = {
  source: GeoSource
  outcome: GeoOutcome
  durationMs?: number
  /** The browser's own wording of the failure (e.g. which location provider gave up). */
  message?: string
}

export const MESSAGE_MAX_LENGTH = 160

export const outcomeForCode = (code: number): GeoOutcome => {
  if (code === 1) return "denied"
  if (code === 2) return "unavailable"
  if (code === 3) return "timeout"
  return "error"
}

const permissionState = async (): Promise<GeoPermission> => {
  try {
    const status = await navigator.permissions?.query({ name: "geolocation" })
    return status?.state ?? "unknown"
  } catch {
    return "unknown"
  }
}

/** Best effort: a lost report must never disturb the visitor. */
export const reportGeolocation = async (report: GeoReport): Promise<void> => {
  if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") return
  try {
    const body = JSON.stringify({
      ...report,
      durationMs: report.durationMs === undefined ? undefined : Math.round(report.durationMs),
      message: report.message?.slice(0, MESSAGE_MAX_LENGTH) || undefined,
      permission: await permissionState(),
    })
    navigator.sendBeacon(GEO_REPORT_PATH, new Blob([body], { type: "application/json" }))
  } catch {
    // Diagnostics only.
  }
}
