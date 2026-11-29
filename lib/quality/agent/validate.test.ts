import { describe, expect, it } from "vitest"
import {
  clampConfidence,
  quoteInSource,
  validateProposalValue,
  valueSupportedByQuote,
} from "./validate"

const context = {
  startDay: "2027-05-22",
  titleFr: "Pierres en Lumières 2024",
  departmentCode: "14",
}

describe("quoteInSource", () => {
  const source = "Lieu : Église Saint-Pierre\nVisite guidée à 21 h, entrée libre et gratuite."

  it("finds a quote whatever the case, spaces or typographic quotes", () => {
    expect(quoteInSource("Visite guidée à 21 h,  ENTRÉE libre", source)).toBe(true)
    expect(quoteInSource("« entrée libre et gratuite »", source)).toBe(true)
  })

  it("refuses a quote that is not in the source, or too short to prove anything", () => {
    expect(quoteInSource("entrée 5 €", source)).toBe(false)
    expect(quoteInSource("à", source)).toBe(false)
    expect(quoteInSource(undefined, source)).toBe(false)
  })
})

describe("validateProposalValue", () => {
  it("keeps only official Normandy communes, with their official spelling", () => {
    expect(validateProposalValue("city", "bayeux", context)).toBe("Bayeux")
    expect(validateProposalValue("city", "Paris", context)).toBeNull()
  })

  it("normalises times and refuses impossible ones", () => {
    expect(validateProposalValue("timeStart", "21h", context)).toBe("21:00")
    expect(validateProposalValue("timeStart", "9:30", context)).toBe("09:30")
    expect(validateProposalValue("timeStart", "25:00", context)).toBeNull()
  })

  it("keeps an end date within a week of the start", () => {
    expect(validateProposalValue("dateEnd", "2027-05-23", context)).toBe("2027-05-23")
    expect(validateProposalValue("dateEnd", "2027-05-21", context)).toBeNull()
    expect(validateProposalValue("dateEnd", "2027-06-30", context)).toBeNull()
  })

  it("treats 'introuvable' and empty answers as no value", () => {
    expect(validateProposalValue("location", "Introuvable", context)).toBeNull()
    expect(validateProposalValue("email", "", context)).toBeNull()
    expect(validateProposalValue("email", 42, context)).toBeNull()
  })

  it("checks contacts, pricing and Normandy postal codes", () => {
    expect(validateProposalValue("email", "Mairie@Bayeux.fr", context)).toBe("mairie@bayeux.fr")
    expect(validateProposalValue("phone", "02 31 92 03 30", context)).toBe("02 31 92 03 30")
    expect(validateProposalValue("website", "https://bayeux.fr/agenda", context)).toBe(
      "https://bayeux.fr/agenda"
    )
    expect(validateProposalValue("website", "javascript:alert(1)", context)).toBeNull()
    expect(validateProposalValue("pricingType", "FREE", context)).toBe("FREE")
    expect(validateProposalValue("pricingType", "UNKNOWN", context)).toBeNull()
    expect(validateProposalValue("postalCode", "75001", context)).toBeNull()
  })

  it("refuses a title equal to the current one and a too short description", () => {
    expect(validateProposalValue("titleFr", "Pierres en Lumières 2024", context)).toBeNull()
    expect(validateProposalValue("descriptionFr", "Trop court.", context)).toBeNull()
  })
})

describe("valueSupportedByQuote", () => {
  it("requires short facts to appear in their quote", () => {
    expect(valueSupportedByQuote("email", "mairie@bayeux.fr", "Contact : mairie@bayeux.fr")).toBe(
      true
    )
    expect(valueSupportedByQuote("email", "info@bayeux.fr", "Contact : mairie@bayeux.fr")).toBe(
      false
    )
    expect(valueSupportedByQuote("phone", "02 31 92 03 30", "Tél. 02.31.92.03.30")).toBe(true)
    expect(valueSupportedByQuote("timeStart", "21:00", "Rendez-vous à 21h devant")).toBe(true)
    expect(valueSupportedByQuote("timeStart", "21:30", "Rendez-vous à 21h devant")).toBe(false)
    expect(valueSupportedByQuote("city", "Bayeux", "à BAYEUX, place")).toBe(true)
    expect(valueSupportedByQuote("dateEnd", "2027-05-23", "jusqu'au dimanche 23 mai")).toBe(true)
  })
})

describe("clampConfidence", () => {
  it("bounds the model's confidence", () => {
    expect(clampConfidence(1.4)).toBe(0.95)
    expect(clampConfidence("0.7")).toBe(0.7)
    expect(clampConfidence("n/a")).toBe(0.5)
    expect(clampConfidence(0.9, 0.8)).toBe(0.8)
  })
})
