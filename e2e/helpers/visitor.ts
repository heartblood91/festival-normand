import { randomBytes } from "node:crypto"

/**
 * A fresh documentation address (2001:db8::/32) as the proxy's last hop, so every
 * visitor gets its own rate limit bucket: runs, retries and a shared Redis never
 * add up, while the limit itself stays as in production.
 */
export const visitorHeaders = () => {
  const groups = randomBytes(8).toString("hex").match(/.{4}/g) ?? []
  return { "x-forwarded-for": `2001:db8:${groups.slice(0, 4).join(":")}::1` }
}

/** A unique tag for visitor names, in base 36: reviews read nine digits as a phone number. */
export const runTag = () => `${Date.now().toString(36)}${randomBytes(2).toString("hex")}`
