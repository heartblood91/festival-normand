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
    expect(formatCity("SAINT-LÔ")).toBe("Saint-Lô")
  })

  it("writes articles and prepositions in lower case after the first word", () => {
    expect(formatCity("BAGNOLES DE L'ORNE NORMANDIE")).toBe("Bagnoles de l'Orne Normandie")
    expect(formatCity("BAZOCHES-SUR-HOENE")).toBe("Bazoches-sur-Hoene")
    expect(formatCity("DOUVRES-LA-DELIVRANDE")).toBe("Douvres-la-Delivrande")
    expect(formatCity("LIVAROT-PAYS-D'AUGE")).toBe("Livarot-Pays-d'Auge")
    expect(formatCity("LONGNY LES VILLAGES")).toBe("Longny les Villages")
    expect(formatCity("Dives-Sur-Mer")).toBe("Dives-sur-Mer")
    expect(formatCity("Mézidon Vallée D'Auge")).toBe("Mézidon Vallée d'Auge")
  })

  it("keeps the capital of the first word", () => {
    expect(formatCity("LE HAVRE")).toBe("Le Havre")
    expect(formatCity("L'AIGLE")).toBe("L'Aigle")
    expect(formatCity("LES ANDELYS")).toBe("Les Andelys")
  })

  it("recases the shouted words of a mixed spelling", () => {
    expect(formatCity("BRETTEVILLE-sur-LAIZE")).toBe("Bretteville-sur-Laize")
  })

  it("keeps towns already written the French way", () => {
    expect(formatCity("Pont-l'Évêque")).toBe("Pont-l'Évêque")
    expect(formatCity("Crèvecœur-en-Auge")).toBe("Crèvecœur-en-Auge")
    expect(formatCity("Le Pin-au-Haras")).toBe("Le Pin-au-Haras")
  })

  it("returns an empty string for missing towns", () => {
    expect(formatCity(null)).toBe("")
    expect(formatCity("  ")).toBe("")
  })
})
