import { describe, expect, it } from "vitest"
import { pricingLabel, pricingTypeFromTariffs } from "./pricing"

const tariff = (label: string | null, min: number | null = null, max: number | null = null) => ({
  label,
  free: label === "Gratuit",
  min,
  max,
})

const labels = { free: "Gratuit", paid: "Payant", unknown: "Non communiqué" }

describe("pricingTypeFromTariffs", () => {
  it("is unknown without any tariff", () => {
    expect(pricingTypeFromTariffs([])).toBe("UNKNOWN")
    expect(pricingTypeFromTariffs([tariff(null)])).toBe("UNKNOWN")
  })

  it("is free when every tariff is free", () => {
    expect(pricingTypeFromTariffs([tariff("Gratuit")])).toBe("FREE")
    expect(pricingTypeFromTariffs([tariff("Gratuit"), tariff("Tarif enfant", 0, 0)])).toBe("FREE")
  })

  it("is paid as soon as one tariff costs something", () => {
    expect(pricingTypeFromTariffs([tariff("Tarif réduit", 5), tariff("Gratuit")])).toBe("PAID")
    expect(pricingTypeFromTariffs([tariff("Tarif de base", 3, 3)])).toBe("PAID")
  })

  it("keeps a lone zero-euro child price as paid text", () => {
    expect(pricingTypeFromTariffs([tariff("Tarif enfant", 0, 0)])).toBe("PAID")
  })

  it("does not treat a free label with an amount as free", () => {
    expect(pricingTypeFromTariffs([{ label: "Gratuit", free: true, min: 4, max: 4 }])).toBe("PAID")
  })
})

describe("pricingLabel", () => {
  it("never infers free from an empty price", () => {
    expect(pricingLabel("UNKNOWN", null, labels)).toBe("Non communiqué")
    expect(pricingLabel("UNKNOWN", "Gratuit", labels)).toBe("Non communiqué")
  })

  it("shows the paid text, or a generic word when it is empty", () => {
    expect(pricingLabel("PAID", "3 € Tarif de base", labels)).toBe("3 € Tarif de base")
    expect(pricingLabel("PAID", "  ", labels)).toBe("Payant")
  })

  it("uses the fixed copy for free events", () => {
    expect(pricingLabel("FREE", "Gratuit (moins de 10 ans)", labels)).toBe("Gratuit")
  })
})
