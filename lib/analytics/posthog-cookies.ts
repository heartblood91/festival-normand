// PostHog keeps its visitor id in `ph_<token>_posthog`, as a cookie and in localStorage.
const POSTHOG_PREFIX = "ph_"

export const isPostHogKey = (name: string) => name.startsWith(POSTHOG_PREFIX)

/** Names of the PostHog cookies in a `document.cookie` string. */
export const posthogCookieNames = (cookies: string) =>
  cookies
    .split(";")
    .map((pair) => pair.split("=")[0].trim())
    .filter(isPostHogKey)

/** The host and its parent domains, where PostHog may have set its cookie (never a bare TLD). */
const cookieDomains = (hostname: string) => {
  if (/^[\d.]+$/.test(hostname) || hostname.includes(":")) return []
  const labels = hostname.split(".")
  return labels.slice(0, -1).map((_, index) => labels.slice(index).join("."))
}

/** `document.cookie` assignments that delete each PostHog cookie, whatever domain set it. */
export const expiredPostHogCookies = (cookies: string, hostname: string) =>
  posthogCookieNames(cookies).flatMap((name) =>
    ["", ...cookieDomains(hostname).map((domain) => `; domain=${domain}`)].map(
      (domain) => `${name}=; Max-Age=0; path=/${domain}`
    )
  )
