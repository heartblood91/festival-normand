import { describe, expect, it } from "vitest"
import { diffWords, formatChangeValue } from "./change-display"

describe("formatChangeValue", () => {
  it("reads dates, pricing types, descriptions and empty values", () => {
    expect(formatChangeValue("dateEnd", "2027-05-22")).toBe("samedi 22 mai 2027")
    expect(formatChangeValue("pricingType", "FREE")).toBe("Gratuit")
    expect(formatChangeValue("descriptionFr", "<p>Visite &amp; concert</p>")).toBe(
      "Visite & concert"
    )
    expect(formatChangeValue("website", "")).toBe("(vide)")
  })

  it("reads categories, children's amounts and photos", () => {
    expect(formatChangeValue("category", "EXPOSITIONS")).toBe("Expositions")
    expect(formatChangeValue("childrenPrice", "5")).toBe("5 €")
    expect(formatChangeValue("childrenPrice", "2.5-8")).toBe("de 2,5 à 8 €")
    expect(
      formatChangeValue(
        "photos",
        JSON.stringify([
          {
            url: "https://cdn.tourinsoft.com/photos/nef%20eclairee.jpg",
            credit: "OT",
            title: "Nef",
          },
          { url: "/media/cover.webp", credit: null, title: null },
        ])
      )
    ).toBe("1. nef eclairee.jpg (Nef, © OT)\n2. /media/cover.webp")
  })
})

describe("diffWords", () => {
  it("marks removed and added words", () => {
    expect(diffWords("Visite du château de Caen", "Visite de l'abbaye de Caen")).toEqual([
      { kind: "same", text: "Visite " },
      { kind: "removed", text: "du château" },
      { kind: "added", text: "de l'abbaye" },
      { kind: "same", text: " de Caen" },
    ])
  })

  it("handles empty sides", () => {
    expect(diffWords("", "Abbaye")).toEqual([{ kind: "added", text: "Abbaye" }])
    expect(diffWords("Abbaye", "")).toEqual([{ kind: "removed", text: "Abbaye" }])
  })

  it("gives up on huge texts", () => {
    const long = "mot ".repeat(3000)
    expect(diffWords(long, `${long}fin`)).toBeNull()
  })
})
