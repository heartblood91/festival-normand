import { describe, expect, it } from "vitest"
import { detectIssues, QUALITY_RULE_CODES, QUALITY_RULES, isQualityRuleCode } from "./rules"
import type { QualityContext, QualityEventInput } from "./types"

const context: QualityContext = {
  edition: { year: 2027, dateStart: "2027-05-21", dateEnd: "2027-05-23" },
  aiAvailable: true,
}

// A complete, correct event: every test changes one thing.
const clean: QualityEventInput = {
  id: "e1",
  titleFr: "Illumination de la cathédrale",
  descriptionFr:
    "<p>La cathédrale Notre-Dame s'illumine pour une soirée de visite guidée, de musique et de lumières.</p>",
  location: "Cathédrale Notre-Dame",
  city: "Bayeux",
  postalCode: "14400",
  department: "CALVADOS",
  dateStart: new Date("2027-05-21T22:00:00Z"),
  dateEnd: null,
  timeStart: "21:00",
  pricingType: "FREE",
  pricingFr: null,
  email: "contact@bayeux.fr",
  phone: "02 31 92 03 30",
  website: "https://www.bayeux.fr",
  latitude: 49.2765,
  longitude: -0.7025,
  coverImage: "events/cathedrale.jpg",
  coverImageAltFr: "La cathédrale illuminée",
  coverImageAltFailedAt: null,
  tourinsoftId: null,
  textsCorrectedAt: null,
  spellingCheck: null,
}

const codes = (changes: Partial<QualityEventInput>) =>
  detectIssues({ ...clean, ...changes }, context).map((issue) => issue.code)

const issue = (changes: Partial<QualityEventInput>, code: string) =>
  detectIssues({ ...clean, ...changes }, context).find((found) => found.code === code)

describe("QUALITY_RULES", () => {
  it("lists every code once", () => {
    expect(new Set(QUALITY_RULE_CODES).size).toBe(QUALITY_RULE_CODES.length)
    expect(isQualityRuleCode("CITY_SPELLING")).toBe(true)
    expect(isQualityRuleCode("toString")).toBe(false)
  })
})

describe("detectIssues", () => {
  it("finds nothing on a complete event", () => {
    expect(codes({})).toEqual([])
  })

  it("gives each issue its rule's severity, field and a fingerprint", () => {
    const found = issue({ city: "BAYEUX" }, "CITY_SPELLING")!
    expect(found).toMatchObject({
      severity: QUALITY_RULES.CITY_SPELLING.severity,
      field: "city",
      key: "CITY_SPELLING",
      fingerprint: "BAYEUX",
    })
  })

  describe("title", () => {
    it("suggests the event year for a past festival year", () => {
      expect(
        issue({ titleFr: "Pierres en Lumières 2025 à Bayeux" }, "TITLE_PAST_YEAR")
      ).toMatchObject({
        suggestion: "Pierres en Lumières 2027 à Bayeux",
      })
    })

    it("flags other past years without guessing a replacement", () => {
      const found = issue({ titleFr: "Jubilé 2025" }, "TITLE_PAST_YEAR")!
      expect(found.suggestion).toBeUndefined()
      expect(codes({ titleFr: "Le donjon de 1066" })).not.toContain("TITLE_PAST_YEAR")
    })

    it("recases shouted town names with the official spelling", () => {
      expect(issue({ titleFr: "Visite au château d'ALENCON" }, "TITLE_UPPERCASE")?.suggestion).toBe(
        "Visite au château d'Alençon"
      )
    })

    it("ignores Roman numerals and short acronyms", () => {
      expect(codes({ titleFr: "Le château de Louis XIV" })).not.toContain("TITLE_UPPERCASE")
      expect(codes({ titleFr: "Concert de l'EMI" })).not.toContain("TITLE_UPPERCASE")
    })

    it("offers the AI's spelling correction while the texts are the ones it read", () => {
      const checked = { titleFr: clean.titleFr, descriptionFr: clean.descriptionFr }
      const corrected = {
        titleFr: clean.titleFr,
        descriptionFr: clean.descriptionFr.replace("s'illumine", "s'illumine enfin"),
      }
      const spellingCheck = { checked, corrected, checkedAt: "2026-11-30T10:00:00.000Z" }

      expect(issue({ spellingCheck }, "TEXT_SPELLING")).toMatchObject({
        severity: "WARNING",
        field: "descriptionFr",
        suggestion: "ajout de « enfin »",
      })
      // An edit after the proofreading makes the correction stale.
      expect(codes({ spellingCheck, titleFr: "Nuit à la cathédrale" })).not.toContain(
        "TEXT_SPELLING"
      )
      // Nothing to offer once applied, or when the AI found nothing.
      expect(
        codes({ spellingCheck: { ...spellingCheck, corrected: checked } })
      ).not.toContain("TEXT_SPELLING")
    })

    it("flags imported texts the proofreading has not seen", () => {
      expect(codes({ tourinsoftId: "PCU123" })).toContain("TEXT_NOT_PROOFREAD")
      expect(codes({ tourinsoftId: "PCU123", textsCorrectedAt: new Date() })).not.toContain(
        "TEXT_NOT_PROOFREAD"
      )
    })
  })

  describe("description", () => {
    it("tells an empty description from a short one", () => {
      expect(codes({ descriptionFr: "<p></p>" })).toContain("DESCRIPTION_MISSING")
      expect(codes({ descriptionFr: "Visite." })).toEqual(["DESCRIPTION_TOO_SHORT"])
    })
  })

  describe("place", () => {
    it("requires a venue and a town", () => {
      expect(codes({ location: " " })).toEqual(["LOCATION_MISSING"])
      expect(codes({ city: "" })).toContain("CITY_MISSING")
    })

    it("suggests the official town name", () => {
      expect(
        issue(
          { city: "st aubin sur mer", postalCode: "14750", latitude: 49.33, longitude: -0.39 },
          "CITY_SPELLING"
        )?.suggestion
      ).toBe("Saint-Aubin-sur-Mer")
    })

    it("suggests the closest town for a typo, but never applies it", () => {
      const found = issue({ city: "Bayeu" }, "CITY_UNKNOWN")!
      expect(found.suggestion).toBe("Bayeux")
      expect(found.messageFr).toContain("Vouliez-vous dire « Bayeux »")
    })

    it("flags a town of another department", () => {
      const found = issue({ department: "ORNE" }, "CITY_DEPARTMENT")!
      expect(found.field).toBe("department")
      expect(found.messageFr).toBe("Bayeux est dans le département 14, pas dans l'Orne (61).")
    })

    it("checks the postal code format, department and town", () => {
      expect(codes({ postalCode: "1440" })).toContain("POSTAL_CODE_INVALID")
      expect(issue({ postalCode: "61400" }, "POSTAL_CODE_DEPARTMENT")?.messageFr).toBe(
        "Le code postal 61400 n'est pas un code du Calvados (14)."
      )
      expect(issue({ postalCode: "14000" }, "POSTAL_CODE_CITY")).toMatchObject({
        messageFr: "Le code postal de Bayeux est 14400, pas 14000.",
        suggestion: "14400",
      })
    })

    it("elides before a vowel and leaves out suggestions for towns with several codes", () => {
      const found = issue(
        { city: "Isigny-sur-Mer", postalCode: "14400", latitude: 49.31, longitude: -1.1 },
        "POSTAL_CODE_CITY"
      )!
      expect(found.messageFr).toBe("Le code postal d'Isigny-sur-Mer est 14230, 14330, pas 14400.")
      expect(found.suggestion).toBeUndefined()
    })
  })

  describe("map position", () => {
    it("treats 0,0 as a missing position", () => {
      expect(codes({ latitude: 0, longitude: 0 })).toEqual(["COORDINATES_MISSING"])
      expect(codes({ latitude: null, longitude: null })).toEqual(["COORDINATES_MISSING"])
    })

    it("flags positions outside Normandy", () => {
      expect(codes({ latitude: 48.85, longitude: 2.35 })).toContain("COORDINATES_OUTSIDE_NORMANDY")
    })

    it("flags a pin far from its town", () => {
      // Caen, 28 km from Bayeux
      const found = issue({ latitude: 49.1846, longitude: -0.3722 }, "COORDINATES_FAR_FROM_CITY")!
      expect(found.messageFr).toMatch(/^Le point sur la carte est à \d+ km de Bayeux\.$/)
    })

    it("flags a pin in another department when the town is unknown", () => {
      // Évreux (27) for a Calvados event in an unlisted hamlet
      const found = issue(
        { city: "Hameau inconnu", postalCode: "14400", latitude: 49.018, longitude: 1.1406 },
        "COORDINATES_OUTSIDE_DEPARTMENT"
      )!
      expect(found.messageFr).toBe(
        "Le point sur la carte est près d'Évreux (27), hors du Calvados (14)."
      )
    })
  })

  describe("dates", () => {
    it("flags an end before the start", () => {
      expect(codes({ dateEnd: new Date("2027-05-19T22:00:00Z") })).toContain(
        "DATE_END_BEFORE_START"
      )
    })

    it("suggests an end date and explains the bulk move", () => {
      const found = issue(
        { dateStart: new Date("2026-05-29T00:00:00Z"), dateEnd: new Date("2025-05-17T22:00:00Z") },
        "DATE_END_BEFORE_START"
      )
      // 22:00 UTC on the 17th is Sunday the 18th in Paris.
      expect(found?.suggestion).toBe("2026-05-31")
      expect(found?.messageFr).toContain("déplacement groupé")
    })

    it("compares Paris days, not UTC instants", () => {
      // 23:30 UTC on the 20th is already the 21st in Paris.
      expect(
        codes({
          dateStart: new Date("2027-05-20T23:30:00Z"),
          dateEnd: new Date("2027-05-21T08:00:00Z"),
        })
      ).toEqual([])
    })

    it("flags dates outside the current edition, not past archives", () => {
      expect(codes({ dateStart: new Date("2027-06-12T10:00:00Z") })).toContain(
        "DATE_OUTSIDE_EDITION"
      )
      expect(codes({ dateStart: new Date("2028-05-19T10:00:00Z") })).toContain(
        "DATE_OUTSIDE_EDITION"
      )
      expect(codes({ dateStart: new Date("2025-05-16T10:00:00Z") })).not.toContain(
        "DATE_OUTSIDE_EDITION"
      )
    })

    it("asks for a start time", () => {
      expect(codes({ timeStart: null })).toEqual(["TIME_MISSING"])
    })
  })

  describe("pricing", () => {
    it("tells an unknown price from an unchosen type", () => {
      expect(codes({ pricingType: "UNKNOWN" })).toEqual(["PRICING_UNKNOWN"])
      expect(codes({ pricingType: "UNKNOWN", pricingFr: "5 €" })).toEqual(["PRICING_TYPE_UNSET"])
    })

    it("only advises on an unknown price", () => {
      expect(issue({ pricingType: "UNKNOWN" }, "PRICING_UNKNOWN")?.severity).toBe("INFO")
    })
  })

  describe("contact", () => {
    it("asks for at least one way to reach the organiser", () => {
      expect(codes({ email: null, phone: "", website: null })).toEqual(["CONTACT_MISSING"])
    })

    it("accepts several comma-separated addresses", () => {
      expect(codes({ email: "a@bayeux.fr, b@bayeux.fr" })).toEqual([])
      expect(issue({ email: "a@bayeux.fr; contact@asso" }, "EMAIL_INVALID")?.messageFr).toBe(
        "L'adresse e-mail « contact@asso » n'est pas valide."
      )
    })

    it("accepts French phone numbers, several in one field", () => {
      expect(codes({ phone: "+33 2 31 92 03 30 / 06 12 34 56 78" })).toEqual([])
      expect(codes({ phone: "1234" })).toEqual(["PHONE_INVALID"])
    })

    it("suggests https:// for a bare domain", () => {
      expect(issue({ website: "www.bayeux.fr" }, "WEBSITE_INVALID")?.suggestion).toBe(
        "https://www.bayeux.fr"
      )
      expect(issue({ website: "voir la mairie" }, "WEBSITE_INVALID")?.suggestion).toBeUndefined()
      expect(codes({ website: "javascript:alert(1)" })).toEqual(["WEBSITE_INVALID"])
    })
  })

  describe("cover", () => {
    const failed = { coverImageAltFailedAt: new Date("2026-11-30T10:00:00Z") }

    it("asks for a picture, and for its text alternative once the AI could not write it", () => {
      expect(codes({ coverImage: null })).toEqual(["COVER_MISSING"])
      expect(codes({ coverImageAltFr: " ", ...failed })).toEqual(["COVER_ALT_MISSING"])
    })

    it("leaves a missing alt to the AI while it can still write it", () => {
      expect(codes({ coverImageAltFr: null })).toEqual([])
      expect(
        detectIssues({ ...clean, coverImageAltFr: null }, { ...context, aiAvailable: false }).map(
          (entry) => entry.code
        )
      ).toEqual(["COVER_ALT_MISSING"])
    })

    it("only advises on a missing text alternative", () => {
      expect(issue({ coverImageAltFr: null, ...failed }, "COVER_ALT_MISSING")?.severity).toBe(
        "INFO"
      )
    })
  })

  it("changes the fingerprint when the checked value changes", () => {
    const before = issue({ city: "BAYEUX" }, "CITY_SPELLING")!.fingerprint
    const after = issue({ city: "bayeux" }, "CITY_SPELLING")!.fingerprint
    expect(before).not.toBe(after)
  })
})
