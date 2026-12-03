import { describe, expect, it } from "vitest"
import { formatCity, toTitleCase } from "./title-case"

describe("toTitleCase", () => {
  it("capitalises each word, hyphen and apostrophe part", () => {
    expect(toTitleCase("DOUVRES-LA-DELIVRANDE")).toBe("Douvres-La-Delivrande")
    expect(toTitleCase("SAINT-LÔ")).toBe("Saint-Lô")
    expect(toTitleCase("L'AIGLE")).toBe("L'Aigle")
  })
})

describe("formatCity", () => {
  it("recases towns stored in capitals", () => {
    expect(formatCity("VALOGNES")).toBe("Valognes")
    expect(formatCity(" MARDILLY ")).toBe("Mardilly")
  })

  it("keeps towns already written in mixed case", () => {
    expect(formatCity("Pont-l'Évêque")).toBe("Pont-l'Évêque")
  })

  it("returns an empty string for missing towns", () => {
    expect(formatCity(null)).toBe("")
    expect(formatCity("  ")).toBe("")
  })
})
