/** A visitor's choice is asked again after six months (CNIL recommendation). */
export const CONSENT_MONTHS = 6

type StoredChoice<T extends string> = { value: T; expiresAt: string }

const expiryFrom = (now: Date) => {
  const expiresAt = new Date(now)
  expiresAt.setMonth(expiresAt.getMonth() + CONSENT_MONTHS)
  return expiresAt
}

/** The record to store for a choice made at `now`. */
export const consentRecord = <T extends string>(value: T, now = new Date()): string =>
  JSON.stringify({ value, expiresAt: expiryFrom(now).toISOString() } satisfies StoredChoice<T>)

/**
 * The stored choice while it is valid, else null. Records from before the expiry
 * (a bare "accepted") carry no date and are asked again.
 */
export const readConsent = <T extends string>(
  raw: string | null,
  allowed: readonly T[],
  now = new Date()
): T | null => {
  if (!raw) return null
  try {
    const record = JSON.parse(raw) as Partial<StoredChoice<string>>
    const expiresAt = Date.parse(record.expiresAt ?? "")
    if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) return null
    return allowed.find((value) => value === record.value) ?? null
  } catch {
    return null
  }
}

/** localStorage throws in some private windows and when site data is blocked. */
export const safeStorage = {
  get: (key: string) => {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set: (key: string, value: string) => {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // The choice then lasts for this page only.
    }
  },
  remove: (key: string) => {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // Nothing stored.
    }
  },
}
