import { describe, expect, it } from "vitest"
import { comparisonKey, frenchTitleCase, levenshtein, withoutArticle } from "./text"

describe("comparisonKey", () => {
  it("ignores case, accents, hyphens and Saint abbreviations", () => {
    expect(comparisonKey("ST-AUBIN-SUR-MER")).toBe("saint aubin sur mer")
    expect(comparisonKey("Saint Aubin sur mer")).toBe("saint aubin sur mer")
    expect(comparisonKey("Ste-Mère-Église")).toBe("sainte mere eglise")
    expect(comparisonKey("Cœur")).toBe("coeur")
  })
})

describe("withoutArticle", () => {
  it("drops a leading article", () => {
    expect(withoutArticle("le mesnil sous jumieges")).toBe("mesnil sous jumieges")
    expect(withoutArticle("l aigle")).toBe("aigle")
    expect(withoutArticle("lessay")).toBe("lessay")
  })
})

describe("frenchTitleCase", () => {
  it("keeps linking words lowercase", () => {
    expect(frenchTitleCase("MESNIL-SOUS-JUMIEGES")).toBe("Mesnil-sous-Jumieges")
    expect(frenchTitleCase("LE CHATEAU DE LA MOTTE")).toBe("Le Chateau de la Motte")
  })
})

describe("levenshtein", () => {
  it("counts edits", () => {
    expect(levenshtein("grangue", "grangues")).toBe(1)
    expect(levenshtein("caen", "caen")).toBe(0)
    expect(levenshtein("", "abc")).toBe(3)
  })
})
