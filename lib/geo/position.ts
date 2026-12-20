import {
  outcomeForCode,
  reportGeolocation,
  type GeoOutcome,
  type GeoSource,
} from "@/lib/geo/report"
import { shareUserPosition } from "@/lib/geo/user-position"

export const FIRST_TIMEOUT_MS = 15_000
export const RETRY_TIMEOUT_MS = 25_000
// Accept a position cached up to 5 minutes ago to dodge GPS warm-up failures
export const POSITION_MAX_AGE_MS = 5 * 60_000

export type GeoErrorKey =
  | "geoNotSupported"
  | "geoDenied"
  | "geoUnavailable"
  | "geoTimeout"
  | "geoError"

export const errorKeyForCode = (code: number): GeoErrorKey => {
  if (code === 1) return "geoDenied"
  if (code === 2) return "geoUnavailable"
  if (code === 3) return "geoTimeout"
  return "geoError"
}

/**
 * Asks the device for its position, once more on a transient failure, and reports the
 * outcome anonymously (no position) so the admin can see whether locating works. A position
 * found is shown on every map of the page.
 */
export const requestPositionWithRetry = (source: GeoSource): Promise<GeolocationPosition> => {
  const startedAt = performance.now()
  const done = (outcome: GeoOutcome, message?: string) =>
    void reportGeolocation({ source, outcome, durationMs: performance.now() - startedAt, message })

  return new Promise((resolve, reject) => {
    const tryOnce = (timeout: number, isRetry: boolean) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          done(isRetry ? "ok-retry" : "ok")
          shareUserPosition(position)
          resolve(position)
        },
        (error) => {
          // Retry once on transient failures (timeout / position unavailable)
          // with a longer deadline. Permission denied is final.
          if (!isRetry && (error.code === 2 || error.code === 3)) {
            tryOnce(RETRY_TIMEOUT_MS, true)
            return
          }
          done(outcomeForCode(error.code), error.message)
          reject(error)
        },
        { enableHighAccuracy: false, timeout, maximumAge: POSITION_MAX_AGE_MS }
      )
    }
    tryOnce(FIRST_TIMEOUT_MS, false)
  })
}
