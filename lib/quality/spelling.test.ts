import { describe, expect, it } from "vitest"
import {
  diffWords,
  formatSpellingChanges,
  parseSpellingCheck,
  pendingSpelling,
  spellingChanges,
} from "./spelling"

const checked = { titleFr: "Le chateau illuminé", descriptionFr: "<p>Les tour s'éclaire.</p>" }
const corrected = { titleFr: "Le château illuminé", descriptionFr: "<p>Les tours s'éclairent.</p>" }
const spellingCheck = { checked, corrected, checkedAt: "2026-11-30T10:00:00.000Z" }

describe("parseSpellingCheck", () => {
  it("reads a stored check and refuses anything else", () => {
    expect(parseSpellingCheck(spellingCheck)).toEqual(spellingCheck)
    expect(parseSpellingCheck(null)).toBeNull()
    expect(parseSpellingCheck({ checked, corrected: { titleFr: 1 } })).toBeNull()
  })
})

describe("pendingSpelling", () => {
  it("returns the correction while the event has the texts the AI read", () => {
    expect(pendingSpelling({ ...checked, spellingCheck })).toEqual(corrected)
  })

  it("drops it once the texts changed or the correction was applied", () => {
    expect(pendingSpelling({ ...checked, titleFr: "Autre", spellingCheck })).toBeNull()
    expect(pendingSpelling({ ...corrected, spellingCheck })).toBeNull()
    expect(
      pendingSpelling({ ...checked, spellingCheck: { ...spellingCheck, corrected: checked } })
    ).toBeNull()
  })
})

describe("diffWords", () => {
  it("lists replaced runs of words", () => {
    expect(diffWords("Les tour s'éclaire ce soir", "Les tours s'éclairent ce soir")).toEqual([
      { from: "tour s'éclaire", to: "tours s'éclairent" },
    ])
  })

  it("finds additions and removals, and nothing in equal texts", () => {
    expect(diffWords("une soirée", "une belle soirée")).toEqual([{ from: "", to: "belle" }])
    expect(diffWords("une une soirée", "une soirée")).toEqual([{ from: "une", to: "" }])
    expect(diffWords("une  soirée\n", "une soirée")).toEqual([])
  })
})

describe("spellingChanges and formatSpellingChanges", () => {
  it("compares the title, then the description's words without its HTML", () => {
    const changes = spellingChanges(checked, corrected)
    expect(changes).toEqual([
      { from: "chateau", to: "château" },
      { from: "tour s'éclaire.", to: "tours s'éclairent." },
    ])
    expect(formatSpellingChanges(changes)).toBe(
      "« chateau » → « château » ; « tour s'éclaire. » → « tours s'éclairent. »"
    )
  })

  it("shows six changes at most", () => {
    const changes = Array.from({ length: 8 }, (_, i) => ({ from: `a${i}`, to: `b${i}` }))
    expect(formatSpellingChanges(changes)).toMatch(/« a5 » → « b5 » ; \+ 2 autres$/)
  })
})
