const BASE = "http://local.invalid"

/**
 * Keeps a post-login redirect on this site. Anything that would leave it
 * ("//host", "/\host", "javascript:", a full URL) falls back to the admin.
 */
export const safeCallbackUrl = (value: string | null | undefined, fallback = "/admin") => {
  if (!value?.startsWith("/")) return fallback
  try {
    const url = new URL(value, BASE)
    return url.origin === BASE ? `${url.pathname}${url.search}${url.hash}` : fallback
  } catch {
    return fallback
  }
}
