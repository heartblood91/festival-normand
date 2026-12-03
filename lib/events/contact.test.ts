import { describe, expect, it } from "vitest"
import { z } from "zod"
import { firstValidEmail, normalizeContact, normalizeWebsite } from "./contact"

describe("normalizeWebsite", () => {
  it("adds https:// to a bare domain", () => {
    expect(normalizeWebsite("abbaye-montivilliers.fr")).toBe("https://abbaye-montivilliers.fr")
    expect(normalizeWebsite("www.ville.fr/agenda")).toBe("https://www.ville.fr/agenda")
  })

  it("keeps an http(s) URL as it is", () => {
    expect(normalizeWebsite("http://example.org/page?a=1")).toBe("http://example.org/page?a=1")
    expect(normalizeWebsite(" https://example.org/a,b ")).toBe("https://example.org/a,b")
    expect(normalizeWebsite("www.a.fr, www.b.fr")).toBe("https://www.a.fr")
  })

  it("drops what is not a website", () => {
    expect(normalizeWebsite("contact@mairie.fr")).toBeNull()
    expect(normalizeWebsite("javascript:alert(1)")).toBeNull()
    expect(normalizeWebsite("néant")).toBeNull()
    expect(normalizeWebsite("")).toBeNull()
    expect(normalizeWebsite(null)).toBeNull()
  })
})

describe("firstValidEmail", () => {
  it("keeps the first valid email of a field holding several", () => {
    expect(firstValidEmail("a@mairie.fr; b@mairie.fr")).toBe("a@mairie.fr")
    expect(firstValidEmail("mairie / a@mairie.fr b@mairie.fr")).toBe("a@mairie.fr")
    expect(firstValidEmail("mailto:a@mairie.fr")).toBe("a@mairie.fr")
    expect(firstValidEmail("pas d'email")).toBeNull()
  })
})

describe("normalizeContact", () => {
  it("moves an email typed as website to an empty email field", () => {
    expect(normalizeContact({ email: null, website: "contact@mairie.fr" })).toEqual({
      email: "contact@mairie.fr",
      website: null,
    })
  })

  it("drops an email typed as website when the email is already set", () => {
    expect(normalizeContact({ email: "a@mairie.fr", website: "b@mairie.fr" })).toEqual({
      email: "a@mairie.fr",
      website: null,
    })
  })

  it("gives values the event form accepts", () => {
    const contact = normalizeContact({
      email: "a@mairie.fr, b@mairie.fr",
      website: "abbaye-montivilliers.fr",
    })
    expect(contact).toEqual({ email: "a@mairie.fr", website: "https://abbaye-montivilliers.fr" })
    // The same rules as eventSchema's email and website fields.
    expect(z.string().email().safeParse(contact.email).success).toBe(true)
    expect(z.string().url().safeParse(contact.website).success).toBe(true)
  })
})
