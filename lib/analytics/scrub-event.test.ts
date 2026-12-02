import { describe, expect, it } from "vitest"
import type { CaptureResult } from "posthog-js"
import { scrubAnalyticsEvent } from "./scrub-event"

const event = (properties: Record<string, unknown>) =>
  ({ uuid: "1", event: "$pageview", properties }) as CaptureResult

describe("scrubAnalyticsEvent", () => {
  it.each([
    "https://site.test/fr/admin/setup-account?token=abc&email=a%40b.fr",
    "https://site.test/en/admin/users",
    "https://site.test/admin",
  ])("drops events from the admin: %s", (url) => {
    expect(scrubAnalyticsEvent(event({ $current_url: url }))).toBeNull()
  })

  it("keeps public pages, minus token and email parameters", () => {
    const result = scrubAnalyticsEvent(
      event({
        $current_url: "https://site.test/fr/evenements?departement=calvados&email=a%40b.fr",
        $referrer: "https://site.test/fr/admin/reset-password?token=secret",
      })
    )
    expect(result?.properties.$current_url).toBe(
      "https://site.test/fr/evenements?departement=calvados"
    )
    expect(result?.properties.$referrer).toBe("https://site.test/fr/admin/reset-password")
  })

  it("does not mistake a public page starting with admin for the admin", () => {
    expect(
      scrubAnalyticsEvent(event({ $current_url: "https://site.test/fr/administration-du-site" }))
    ).not.toBeNull()
  })
})
