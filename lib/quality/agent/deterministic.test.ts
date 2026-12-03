import { describe, expect, it } from "vitest"
import type { QualityEventInput } from "@/lib/quality/types"
import { listProposals } from "./deterministic"

const event = (overrides: Partial<QualityEventInput>): QualityEventInput => ({
  id: "e1",
  titleFr: "Illumination",
  descriptionFr: "",
  location: "Église",
  city: "",
  postalCode: "",
  department: "CALVADOS",
  dateStart: new Date("2027-05-22T19:00:00Z"),
  dateEnd: null,
  timeStart: null,
  pricingType: "UNKNOWN",
  pricingFr: null,
  email: null,
  phone: null,
  website: null,
  latitude: null,
  longitude: null,
  coverImage: null,
  coverImageAltFr: null,
  coverImageAltFailedAt: null,
  tourinsoftId: null,
  textsCorrectedAt: null,
  spellingCheck: null,
  ...overrides,
})

describe("listProposals", () => {
  it("names the only commune of a postal code", () => {
    const [draft] = listProposals("CITY_MISSING", event({ postalCode: "14990" }))
    expect(draft).toMatchObject({
      field: "city",
      value: "Bernières-sur-Mer",
      source: "Liste officielle des communes",
      confidence: 0.9,
    })
  })

  it("uses the commune under the map pin when the postal code is shared", () => {
    const [draft] = listProposals(
      "CITY_MISSING",
      event({ postalCode: "14400", latitude: 49.2765, longitude: -0.7025 })
    )
    expect(draft).toMatchObject({ field: "city", value: "Bayeux", confidence: 0.8 })
    expect(draft.rationale).toContain("0,1 km du centre de Bayeux")
  })

  it("proposes nothing when the pin is far from every commune of the department", () => {
    expect(listProposals("CITY_MISSING", event({ latitude: 49.9, longitude: -0.7025 }))).toEqual([])
    expect(listProposals("CITY_MISSING", event({}))).toEqual([])
  })

  it("fixes an invalid postal code from a town with a single code", () => {
    expect(
      listProposals("POSTAL_CODE_INVALID", event({ city: "Bayeux", postalCode: "1440" }))
    ).toMatchObject([{ field: "postalCode", value: "14400", confidence: 0.95 }])
    expect(
      listProposals("POSTAL_CODE_INVALID", event({ city: "Aure sur Mer", postalCode: "" }))
    ).toEqual([])
  })

  it("leaves the other rules to the AI", () => {
    expect(listProposals("TIME_MISSING", event({ city: "Bayeux" }))).toEqual([])
  })
})
