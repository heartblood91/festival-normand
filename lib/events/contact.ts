import { z } from "zod"

// Legacy and syndicated records often hold a bare domain, an email in the website
// field or several emails in one: the event form would then refuse to save the draft.

const EMAIL = z.string().email()
const URL_SCHEMA = z.string().url()

const tokens = (value: string | null | undefined) =>
  (value ?? "")
    .split(/[\s,;]+/)
    .map((token) => token.replace(/^mailto:/i, "").replace(/^<|>$/g, ""))
    .filter(Boolean)

const isEmail = (value: string) => EMAIL.safeParse(value).success

/** The first valid email of a field that may hold several, or null. */
export const firstValidEmail = (value: string | null | undefined): string | null =>
  tokens(value).find(isEmail) ?? null

/** An http(s) URL the form accepts, adding https:// to a bare domain; null otherwise. */
export const normalizeWebsite = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? "").trim()
  if (/^https?:\/\//i.test(trimmed) && URL_SCHEMA.safeParse(trimmed).success) return trimmed
  const [first] = tokens(value)
  if (!first || isEmail(first)) return null
  const url = /^[a-z][a-z\d+.-]*:/i.test(first) ? first : `https://${first.replace(/^\/+/, "")}`
  if (!URL_SCHEMA.safeParse(url).success) return null
  try {
    const { protocol, hostname } = new URL(url)
    if (protocol !== "http:" && protocol !== "https:") return null
    return hostname.includes(".") ? url : null
  } catch {
    return null
  }
}

/** Email and website as the event form validates them; an email typed as website moves over. */
export const normalizeContact = ({
  email,
  website,
}: {
  email: string | null | undefined
  website: string | null | undefined
}): { email: string | null; website: string | null } => ({
  email: firstValidEmail(email) ?? firstValidEmail(website),
  website: normalizeWebsite(website),
})
