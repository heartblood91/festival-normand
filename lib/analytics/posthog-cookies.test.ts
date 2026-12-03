import { describe, it, expect } from "vitest"
import { expiredPostHogCookies, posthogCookieNames } from "./posthog-cookies"

describe("PostHog cookies", () => {
  const cookies = "theme=dark; ph_phc_abc_posthog=%7B%7D; other=1; ph_phc_abc_window_id=x"

  it("finds only PostHog cookies", () => {
    expect(posthogCookieNames(cookies)).toEqual(["ph_phc_abc_posthog", "ph_phc_abc_window_id"])
    expect(posthogCookieNames("")).toEqual([])
  })

  it("expires them on the host and every parent domain", () => {
    expect(expiredPostHogCookies("ph_a=1", "www.pierresenlumieres.fr")).toEqual([
      "ph_a=; Max-Age=0; path=/",
      "ph_a=; Max-Age=0; path=/; domain=www.pierresenlumieres.fr",
      "ph_a=; Max-Age=0; path=/; domain=pierresenlumieres.fr",
    ])
  })

  it("expires host-only cookies on an IP address", () => {
    expect(expiredPostHogCookies("ph_a=1", "127.0.0.1")).toEqual(["ph_a=; Max-Age=0; path=/"])
  })
})
