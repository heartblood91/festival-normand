import { describe, expect, it } from "vitest"
import { cityKey, uniqueCities } from "./city-suggestions"

describe("cityKey", () => {
  it("ignores case, accents and outer spaces", () => {
    expect(cityKey(" ALENCON ")).toBe(cityKey("Alençon"))
    expect(cityKey("MÉZIDON VALLÉE D'AUGE")).toBe(cityKey("Mézidon Vallée D'Auge"))
  })
})

describe("uniqueCities", () => {
  it("keeps one entry per town, with its accented spelling", () => {
    expect(
      uniqueCities([
        { city: "ALENCON", count: 4 },
        { city: "Alençon", count: 1 },
        { city: "SAINTE-CERONNE-LES-MORTAGNE", count: 1 },
        { city: "Sainte-Céronne-lès-Mortagne", count: 1 },
      ])
    ).toEqual(["Alençon", "Sainte-Céronne-lès-Mortagne"])
  })

  it("prefers mixed case over capitals", () => {
    expect(
      uniqueCities([
        { city: "BAYEUX", count: 9 },
        { city: "Bayeux", count: 5 },
      ])
    ).toEqual(["Bayeux"])
  })

  it("recases a town only ever stored in capitals", () => {
    expect(uniqueCities([{ city: "LES ANDELYS", count: 3 }])).toEqual(["Les Andelys"])
  })

  it("prefers the most used spelling between equally good ones", () => {
    expect(
      uniqueCities([
        { city: "Dives-Sur-Mer", count: 1 },
        { city: "Dives-sur-Mer", count: 4 },
      ])
    ).toEqual(["Dives-sur-Mer"])
  })

  it("drops empty towns and sorts in French order", () => {
    expect(
      uniqueCities([
        { city: "  ", count: 2 },
        { city: "Évreux", count: 1 },
        { city: "Falaise", count: 1 },
        { city: "Caen", count: 1 },
      ])
    ).toEqual(["Caen", "Évreux", "Falaise"])
  })
})
