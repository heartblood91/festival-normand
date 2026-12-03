import { describe, it, expect } from "vitest"
import { consentRecord, readConsent } from "./storage"

const CHOICES = ["accepted", "refused"] as const

describe("consent storage", () => {
  const madeAt = new Date("2026-12-02T10:00:00Z")

  it("keeps a choice for six months", () => {
    const record = consentRecord("accepted", madeAt)
    expect(readConsent(record, CHOICES, new Date("2027-06-01T10:00:00Z"))).toBe("accepted")
    expect(readConsent(record, CHOICES, new Date("2027-06-02T10:00:00Z"))).toBeNull()
  })

  it("asks again when the record has no date, is unknown or unreadable", () => {
    expect(readConsent("accepted", CHOICES, madeAt)).toBeNull()
    expect(readConsent(null, CHOICES, madeAt)).toBeNull()
    expect(readConsent("{", CHOICES, madeAt)).toBeNull()
    expect(readConsent(consentRecord("maybe", madeAt), CHOICES, madeAt)).toBeNull()
  })
})
