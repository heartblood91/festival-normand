import { describe, expect, it } from "vitest"
import {
  audienceFromText,
  formatEuros,
  pricingDisplay,
  pricingFromTariffs,
  type PricingLabels,
  type TariffFacts,
} from "./pricing"

const tariff = (
  audience: TariffFacts["audience"],
  min: number | null = null,
  { free = false, label = "Tarif" }: { free?: boolean; label?: string | null } = {}
): TariffFacts => ({ audience, min, max: min, free, label })

const labels: PricingLabels = {
  free: "Gratuit",
  freeForAll: "Gratuit pour tous",
  paid: "Payant",
  unknown: "Non communiqué",
  freeShort: "gratuit",
  paidShort: "payant",
  unknownShort: "non communiqué",
  adults: (value) => `Adultes : ${value}`,
  children: (value) => `Enfants : ${value}`,
}

const normalize = (value: string) => value.replace(/\s/g, " ")
const display = (input: Parameters<typeof pricingDisplay>[0], locale = "fr") => {
  const { tags, detail } = pricingDisplay(input, labels, locale)
  return { tags: tags.map(normalize), detail }
}
const show = (tariffs: TariffFacts[], pricing: string | null = null) =>
  display({ ...pricingFromTariffs(tariffs), pricing })

describe("pricingFromTariffs", () => {
  it("is unknown for both audiences without any tariff", () => {
    expect(pricingFromTariffs([])).toEqual({
      pricingType: "UNKNOWN",
      childrenPricingType: "UNKNOWN",
      childrenPriceMin: null,
      childrenPriceMax: null,
    })
    expect(pricingFromTariffs([tariff("general", null, { label: null })]).pricingType).toBe(
      "UNKNOWN"
    )
  })

  it("keeps a lone free child tariff for children only (Colombières)", () => {
    expect(pricingFromTariffs([tariff("children", 0)])).toMatchObject({
      pricingType: "UNKNOWN",
      childrenPricingType: "FREE",
    })
  })

  it("keeps a lone paid child tariff with its amount (concert)", () => {
    expect(pricingFromTariffs([tariff("children", 5)])).toEqual({
      pricingType: "UNKNOWN",
      childrenPricingType: "PAID",
      childrenPriceMin: 5,
      childrenPriceMax: 5,
    })
  })

  it("is free for everyone with a free tariff and nothing to pay (Maison Bleue)", () => {
    expect(
      pricingFromTariffs([
        tariff("general", null, { free: true, label: "Gratuit" }),
        tariff("children", 0),
        tariff("reduced", 0),
      ])
    ).toMatchObject({ pricingType: "FREE", childrenPricingType: "FREE" })
  })

  it("is paid as soon as a general or reduced tariff costs something", () => {
    expect(pricingFromTariffs([tariff("reduced", 5), tariff("children", 0)])).toMatchObject({
      pricingType: "PAID",
      childrenPricingType: "FREE",
    })
    expect(pricingFromTariffs([tariff("general", 8)]).pricingType).toBe("PAID")
  })

  it("does not read a free reduced tariff as a general price", () => {
    expect(pricingFromTariffs([tariff("reduced", 0)]).pricingType).toBe("UNKNOWN")
  })

  it("does not treat a free label with an amount as free", () => {
    expect(
      pricingFromTariffs([tariff("general", 4, { free: true, label: "Gratuit" })]).pricingType
    ).toBe("PAID")
  })

  it("never reads a child tariff without an amount as free", () => {
    expect(pricingFromTariffs([tariff("children")]).childrenPricingType).toBe("UNKNOWN")
  })

  it("spans the child amounts", () => {
    expect(
      pricingFromTariffs([
        { audience: "children", min: 3, max: 5, free: false, label: "Enfant" },
        tariff("children", 4),
      ])
    ).toMatchObject({ childrenPriceMin: 3, childrenPriceMax: 5 })
  })
})

describe("audienceFromText", () => {
  it("reads children and reduced tariffs from their text", () => {
    expect(audienceFromText("Tarif enfant")).toBe("children")
    expect(audienceFromText("Gratuit", "moins de 10 ans")).toBe("children")
    expect(audienceFromText("Tarif réduit")).toBe("reduced")
    expect(audienceFromText("Plein tarif")).toBe("general")
  })
})

describe("pricingDisplay", () => {
  it("shows the four reference offers without inventing a price", () => {
    expect(show([tariff("children", 0)])).toEqual({
      tags: ["Adultes : non communiqué", "Enfants : gratuit"],
      detail: null,
    })
    expect(show([tariff("children", 5)])).toEqual({
      tags: ["Adultes : non communiqué", "Enfants : 5 €"],
      detail: null,
    })
    expect(
      show([tariff("general", null, { free: true }), tariff("children", 0), tariff("reduced", 0)])
    ).toEqual({ tags: ["Gratuit pour tous"], detail: null })
    expect(show([])).toEqual({ tags: ["Non communiqué"], detail: null })
  })

  it("keeps the general price alone when nothing is known about children", () => {
    const base = {
      childrenPricingType: "UNKNOWN",
      childrenPriceMin: null,
      childrenPriceMax: null,
    } as const
    expect(display({ ...base, pricingType: "PAID", pricing: "8 € plein tarif" })).toEqual({
      tags: [],
      detail: "8 € plein tarif",
    })
    expect(display({ ...base, pricingType: "PAID", pricing: "  " }).tags).toEqual(["Payant"])
    expect(display({ ...base, pricingType: "FREE", pricing: "Gratuit" }).tags).toEqual(["Gratuit"])
    expect(display({ ...base, pricingType: "UNKNOWN", pricing: "Gratuit" }).tags).toEqual([
      "Non communiqué",
    ])
  })

  it("adds the free text under paid adults with a known children's price", () => {
    expect(
      display({
        pricingType: "PAID",
        childrenPricingType: "FREE",
        childrenPriceMin: null,
        childrenPriceMax: null,
        pricing: "8 € plein tarif, gratuit pour les enfants",
      })
    ).toEqual({
      tags: ["Adultes : payant", "Enfants : gratuit"],
      detail: "8 € plein tarif, gratuit pour les enfants",
    })
  })

  it("splits a free general price when children pay", () => {
    expect(
      display({
        pricingType: "FREE",
        childrenPricingType: "PAID",
        childrenPriceMin: null,
        childrenPriceMax: null,
        pricing: null,
      }).tags
    ).toEqual(["Adultes : gratuit", "Enfants : payant"])
  })
})

describe("formatEuros", () => {
  it("formats amounts and ranges per locale", () => {
    expect(normalize(formatEuros(5, 5, "fr") ?? "")).toBe("5 €")
    expect(normalize(formatEuros(2.5, 2.5, "fr") ?? "")).toBe("2,50 €")
    expect(normalize(formatEuros(3, 5, "fr") ?? "")).toBe("3–5 €")
    expect(formatEuros(5, null, "en")).toBe("€5")
    expect(formatEuros(null, null, "fr")).toBeNull()
  })
})
