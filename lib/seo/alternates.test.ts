import { describe, expect, it } from "vitest"
import { localeAlternates } from "./alternates"

describe("localeAlternates", () => {
  it("points to the page itself and to each translation", () => {
    expect(localeAlternates("en", "/evenement/abbaye")).toEqual({
      canonical: "https://pierresenlumieres.fr/en/evenement/abbaye",
      languages: {
        fr: "https://pierresenlumieres.fr/fr/evenement/abbaye",
        en: "https://pierresenlumieres.fr/en/evenement/abbaye",
        "x-default": "https://pierresenlumieres.fr/fr/evenement/abbaye",
      },
    })
  })

  it("handles the home page", () => {
    expect(localeAlternates("fr")?.canonical).toBe("https://pierresenlumieres.fr/fr")
  })
})
