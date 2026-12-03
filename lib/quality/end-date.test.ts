import { describe, expect, it } from "vitest"
import { explainEndBeforeStart, inferEndDate } from "./end-date"

describe("inferEndDate", () => {
  // Production case: starts moved to Fri 29 May 2026, ends left on the 2025 weekend.
  it("keeps the old end's weekday inside the start's weekend after a bulk move", () => {
    expect(inferEndDate("2026-05-29", "2025-05-17")).toEqual({
      day: "2026-05-30",
      bulkMoved: true,
      kind: "same-weekday",
    })
    expect(inferEndDate("2026-05-29", "2025-05-18").day).toBe("2026-05-31")
    expect(inferEndDate("2026-05-29", "2024-05-19").day).toBe("2026-05-31")
  })

  it("falls back to a single day when the weekday says nothing", () => {
    // Old end on a Friday, like the new start.
    expect(inferEndDate("2026-05-29", "2025-05-16")).toMatchObject({
      day: "2026-05-29",
      kind: "same-day",
    })
    // Tuesday: more than a weekend away.
    expect(inferEndDate("2026-05-29", "2025-05-13").day).toBe("2026-05-29")
  })

  it("suggests a single day for a typo within the same year", () => {
    expect(inferEndDate("2027-05-22", "2027-05-21")).toEqual({
      day: "2027-05-22",
      bulkMoved: false,
      kind: "same-day",
    })
  })
})

describe("explainEndBeforeStart", () => {
  it("says what is wrong, the probable cause and what the fix does", () => {
    const { messageFr } = explainEndBeforeStart("2026-05-29", "2025-05-17")
    expect(messageFr).toContain(
      "La date de fin (samedi 17 mai 2025) est avant la date de début (vendredi 29 mai 2026)"
    )
    expect(messageFr).toContain("reportée sur l'édition 2026 lors d'un déplacement groupé")
    expect(messageFr).toContain("met la fin au samedi 30 mai 2026")
    expect(messageFr).toContain("Vérifiez aussi la date de début")
  })

  it("points at a typing mistake within the same year", () => {
    const { messageFr } = explainEndBeforeStart("2027-05-22", "2027-05-21")
    expect(messageFr).toContain("erreur de saisie")
    expect(messageFr).toContain("corrigez plutôt la date de fin à la main")
  })
})
