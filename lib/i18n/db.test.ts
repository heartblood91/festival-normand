import { describe, expect, it } from "vitest"
import { fallbackLang, localizeEntity } from "./db"

const news = { titleFr: "Titre", titleEn: "Title", excerptFr: "Résumé", excerptEn: null }

describe("localizeEntity", () => {
  it("lists the fields shown in French on an English page", () => {
    const en = localizeEntity(news, "en", ["title", "excerpt"])
    expect(en.title).toBe("Title")
    expect(en.excerpt).toBe("Résumé")
    expect(en.frFallbacks).toEqual(["excerpt"])
    expect(fallbackLang(en, "excerpt")).toBe("fr")
    expect(fallbackLang(en, "title")).toBeUndefined()
  })

  it("has no fallback in French, for blank translations or empty French text", () => {
    expect(localizeEntity(news, "fr", ["title", "excerpt"]).frFallbacks).toEqual([])
    const blank = localizeEntity({ titleFr: "Titre", titleEn: "  " }, "en", ["title"])
    expect(blank.title).toBe("Titre")
    expect(blank.frFallbacks).toEqual(["title"])
    expect(localizeEntity({ titleFr: "", titleEn: null }, "en", ["title"]).frFallbacks).toEqual([])
  })

  it("tolerates entities cached before the field existed", () => {
    expect(fallbackLang({}, "title")).toBeUndefined()
    expect(fallbackLang(null, "title")).toBeUndefined()
  })
})
