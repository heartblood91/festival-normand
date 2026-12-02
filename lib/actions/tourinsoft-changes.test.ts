import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockRequireRole, mockResolve, mockRefresh, mockUpdateTag, mockPrisma } = vi.hoisted(() => ({
  mockRequireRole: vi.fn(),
  mockResolve: vi.fn(),
  mockRefresh: vi.fn(),
  mockUpdateTag: vi.fn(),
  mockPrisma: { tourinsoftChange: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() } },
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/rbac", () => ({ requireRole: mockRequireRole }))
vi.mock("@/lib/quality/store", () => ({ refreshEventQuality: mockRefresh }))
vi.mock("@/lib/tourinsoft/changes", () => ({ resolveTourinsoftChanges: mockResolve }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: mockUpdateTag }))

import { getEventTourinsoftChanges, resolveTourinsoftChangesAction } from "./tourinsoft-changes"

beforeEach(() => {
  vi.clearAllMocks()
  mockRequireRole.mockResolvedValue({ id: "u1", name: "Camille", role: "EDITOR", departments: [] })
  mockResolve.mockResolvedValue({
    count: 1,
    events: new Map([["e1", { slug: "canon", published: true }]]),
  })
})

describe("tourinsoft change actions", () => {
  it("require an editor before anything else", async () => {
    mockRequireRole.mockRejectedValue(new Error("Unauthorized: not authenticated"))
    expect(await resolveTourinsoftChangesAction(["c1"], "accept")).toEqual({
      success: false,
      message: "Unauthorized: not authenticated",
    })
    await expect(getEventTourinsoftChanges("e1")).rejects.toThrow("Unauthorized")
    expect(mockResolve).not.toHaveBeenCalled()
    expect(mockPrisma.tourinsoftChange.findMany).not.toHaveBeenCalled()
  })

  it("refuses empty, oversized or unknown requests", async () => {
    expect((await resolveTourinsoftChangesAction([], "accept")).success).toBe(false)
    const many = Array.from({ length: 201 }, (_, i) => `c${i}`)
    expect((await resolveTourinsoftChangesAction(many, "keep")).success).toBe(false)
    expect(
      (await resolveTourinsoftChangesAction(["c1"], "drop" as unknown as "keep")).success
    ).toBe(false)
    expect(mockResolve).not.toHaveBeenCalled()
  })

  it("accepts as the signed-in editor and refreshes quality and public pages", async () => {
    const result = await resolveTourinsoftChangesAction(["c1"], "accept")
    expect(result).toEqual({ success: true, message: "1 valeur Tourinsoft acceptée." })
    expect(mockResolve).toHaveBeenCalledWith(["c1"], "accept", { id: "u1", name: "Camille" })
    expect(mockRefresh).toHaveBeenCalledWith("e1")
    expect(mockUpdateTag).toHaveBeenCalledWith("events")
  })

  it("keeps without touching quality or the public site", async () => {
    mockResolve.mockResolvedValue({
      count: 2,
      events: new Map([["e1", { slug: "canon", published: true }]]),
    })
    const result = await resolveTourinsoftChangesAction(["c1", "c2"], "keep")
    expect(result).toEqual({ success: true, message: "2 versions de l'éditeur gardées." })
    expect(mockRefresh).not.toHaveBeenCalled()
    expect(mockUpdateTag).not.toHaveBeenCalled()
  })

  it("says when the changes were already handled", async () => {
    mockResolve.mockResolvedValue({ count: 0, events: new Map() })
    expect(await resolveTourinsoftChangesAction(["c1"], "keep")).toEqual({
      success: false,
      message: "Ces modifications ont déjà été traitées.",
    })
  })
})

describe("local editors", () => {
  it("cannot resolve another department's Tourinsoft change", async () => {
    mockRequireRole.mockResolvedValue({
      id: "u2",
      name: "Lou",
      role: "EDITOR",
      departments: ["ORNE"],
    })
    mockPrisma.tourinsoftChange.count.mockResolvedValue(1)
    const result = await resolveTourinsoftChangesAction(["c-eure"], "accept")
    expect(result.success).toBe(false)
    expect(result.message).toContain("refusée")
    expect(mockResolve).not.toHaveBeenCalled()
  })
})
