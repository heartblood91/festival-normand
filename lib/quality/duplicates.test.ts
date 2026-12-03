import { describe, expect, it } from "vitest"
import { detectDuplicates, isDuplicate, type DuplicateCandidate } from "./duplicates"

const event: DuplicateCandidate = {
  id: "a",
  titleFr: "Illumination de l'église",
  location: "Église Saint-Martin",
  city: "Bayeux",
  postalCode: "14400",
  department: "CALVADOS",
  dateStart: new Date("2027-05-21T19:00:00Z"),
}

const other = (changes: Partial<DuplicateCandidate>): DuplicateCandidate => ({
  ...event,
  id: "b",
  titleFr: "Concert",
  ...changes,
})

describe("isDuplicate", () => {
  it("matches the same venue in the same town on the same night", () => {
    expect(isDuplicate(event, other({ location: "EGLISE ST MARTIN" }))).toBe(true)
  })

  it("matches the same title in the same town", () => {
    expect(isDuplicate(event, other({ titleFr: event.titleFr, location: "Parvis" }))).toBe(true)
  })

  it("compares Paris days", () => {
    // 22:30 UTC on the 21st is the 22nd in Paris.
    expect(isDuplicate(event, other({ dateStart: new Date("2027-05-21T22:30:00Z") }))).toBe(false)
    expect(isDuplicate(event, other({ dateStart: new Date("2027-05-21T08:00:00Z") }))).toBe(true)
  })

  it("never matches an event with itself or across departments", () => {
    expect(isDuplicate(event, event)).toBe(false)
    expect(isDuplicate(event, other({ department: "MANCHE" }))).toBe(false)
  })

  it("needs a precise address when a town is missing", () => {
    const noCity = other({ city: "", location: "Église Saint-Martin" })
    expect(isDuplicate(event, noCity)).toBe(true)
    expect(
      isDuplicate(
        other({ city: "", location: "Le bourg" }),
        other({ id: "c", city: "", location: "Le bourg" })
      )
    ).toBe(false)
    expect(isDuplicate(event, other({ city: "", location: "" }))).toBe(false)
  })
})

describe("detectDuplicates", () => {
  it("returns one issue per other event, keyed and linked to it", () => {
    const issues = detectDuplicates(event, [
      event,
      other({ location: event.location }),
      other({ id: "c", location: "Musée" }),
    ])
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({
      code: "DUPLICATE",
      key: "DUPLICATE:b",
      relatedEventId: "b",
      messageFr: "Même lieu et même date que « Concert » (Bayeux).",
    })
  })

  it("gives both sides the same fingerprint", () => {
    const b = other({ location: event.location })
    expect(detectDuplicates(event, [b])[0].fingerprint).toBe(
      detectDuplicates(b, [event])[0].fingerprint
    )
  })
})
