import { createHash, timingSafeEqual } from "node:crypto"

const digest = (value: string) => createHash("sha256").update(value).digest()

/** Constant-time comparison; an unset or empty secret never matches. */
export const secretMatches = (given: string | null | undefined, secret: string | undefined) =>
  Boolean(secret && given) && timingSafeEqual(digest(given ?? ""), digest(secret ?? ""))
