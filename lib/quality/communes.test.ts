import { describe, expect, it } from "vitest"
import { closestCommuneName, COMMUNES, findCommune, nearestCommune } from "./communes"

describe("findCommune", () => {
  it("finds the official name whatever the spelling", () => {
    expect(findCommune("ALENCON")?.name).toBe("Alençon")
    expect(findCommune("st aubin sur mer", { departmentCode: "14" })?.departmentCode).toBe("14")
    expect(findCommune("st aubin sur mer", { departmentCode: "76" })?.departmentCode).toBe("76")
  })

  it("tolerates a missing article", () => {
    expect(findCommune("Mesnil-sous-Jumièges")?.name).toBe("Le Mesnil-sous-Jumièges")
  })

  it("returns null for blank or unknown names", () => {
    expect(findCommune("  ")).toBeNull()
    expect(findCommune("Paris")).toBeNull()
  })
})

describe("closestCommuneName", () => {
  it("suggests a commune of the same postal code for a typo", () => {
    expect(closestCommuneName("Alenson", "61000")?.name).toBe("Alençon")
  })

  it("does not guess far-off names", () => {
    expect(closestCommuneName("Bordeaux", "61000")).toBeNull()
  })
})

describe("nearestCommune", () => {
  it("finds the commune at a point, optionally within a department", () => {
    const alencon = COMMUNES.find((commune) => commune.name === "Alençon")!
    expect(nearestCommune(alencon)?.commune.name).toBe("Alençon")
    expect(nearestCommune(alencon, "14")?.commune.departmentCode).toBe("14")
  })
})
