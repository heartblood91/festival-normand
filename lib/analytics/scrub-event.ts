import type { CaptureResult } from "posthog-js"

const ADMIN_PATH = /^\/(?:(?:fr|en)\/)?admin(?:\/|$)/
const URL_PROPERTIES = ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer"]
const PRIVATE_PARAMS = ["token", "email", "callbackUrl"]

const pathOf = (value: unknown) => {
  if (typeof value !== "string") return null
  try {
    return new URL(value).pathname
  } catch {
    return null
  }
}

const withoutPrivateParams = (value: unknown) => {
  if (typeof value !== "string") return value
  try {
    const url = new URL(value)
    for (const name of PRIVATE_PARAMS) url.searchParams.delete(name)
    return url.toString()
  } catch {
    return value
  }
}

/**
 * PostHog before_send: nothing is sent from the admin (personal data on
 * screen, invitation and reset tokens in its URLs), and token or email query
 * parameters never leave in a public page's URLs.
 */
export const scrubAnalyticsEvent = (event: CaptureResult | null): CaptureResult | null => {
  if (!event) return null
  const properties = event.properties ?? {}
  const path = typeof properties.$pathname === "string" ? properties.$pathname : null
  if (ADMIN_PATH.test(path ?? pathOf(properties.$current_url) ?? "")) return null
  const scrubbed = { ...properties }
  for (const key of URL_PROPERTIES) {
    if (key in scrubbed) scrubbed[key] = withoutPrivateParams(scrubbed[key])
  }
  return { ...event, properties: scrubbed }
}
