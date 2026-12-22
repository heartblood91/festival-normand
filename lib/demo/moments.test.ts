import { describe, expect, it } from "vitest"
import { buildEdition } from "@/lib/festival/edition"
import { demoScene, isDemoMoment } from "./moments"

const current = buildEdition({ year: 2027, dateStart: "2027-05-21", dateEnd: "2027-05-23" })

describe("demoScene", () => {
  it("plays the second night of the current edition", () => {
    const scene = demoScene("pendant", current)
    expect(scene.edition).toBe(current)
    expect(scene.mode).toBe("upcoming")
    expect(scene.tonight?.code).toBe("22")
    expect(scene.notice).toContain("samedi 22 mai 2027")
  })

  it("keeps working with a single night", () => {
    const single = buildEdition({ year: 2027, dateStart: "2027-05-21", dateEnd: "2027-05-21" })
    expect(demoScene("pendant", single).tonight?.code).toBe("21")
  })

  it("looks back on the last edition held", () => {
    const scene = demoScene("apres", current)
    expect(scene.edition.year).toBe(2026)
    expect(scene.mode).toBe("bilan")
    expect(scene.tonight).toBeNull()
  })
})

describe("isDemoMoment", () => {
  it("accepts only known moments", () => {
    expect(isDemoMoment("pendant")).toBe(true)
    expect(isDemoMoment("avant")).toBe(false)
  })
})
