import { describe, it, expect } from "vitest"
import { partnerSchema } from "./partner"
import { registrationLinkUrlSchema } from "./registration-link"
import { webUrlSchema } from "./web-url"

describe("webUrlSchema", () => {
  it.each(["https://www.chateau.fr", "http://mairie.fr/visite?x=1", " https://a.fr "])(
    "accepts %s",
    (value) => expect(webUrlSchema.safeParse(value).success).toBe(true)
  )

  it.each([
    "javascript:alert(document.cookie)",
    "JAVASCRIPT://%0aalert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "vbscript:msgbox(1)",
    "pas une url",
  ])("refuses %s", (value) => expect(webUrlSchema.safeParse(value).success).toBe(false))

  it("guards the partner and registration links", () => {
    const link = "javascript:alert(1)"
    expect(partnerSchema.shape.website.safeParse(link).success).toBe(false)
    expect(registrationLinkUrlSchema.safeParse(link).success).toBe(false)
    expect(registrationLinkUrlSchema.safeParse("").success).toBe(true)
  })
})
