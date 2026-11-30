import { describe, it, expect, vi, beforeEach } from "vitest"

const { mockPrisma, mockRequireRole, mockRefresh, mockRefreshAll, mockUpdateTag, mockMark, mockMarkHuman } =
  vi.hoisted(() => ({
    mockPrisma: {
      qualityIssue: { findMany: vi.fn(), updateMany: vi.fn() },
      event: { update: vi.fn() },
    },
    mockRequireRole: vi.fn(),
    mockRefresh: vi.fn(),
    mockRefreshAll: vi.fn(),
    mockUpdateTag: vi.fn(),
    mockMark: vi.fn(),
    mockMarkHuman: vi.fn(),
  }))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/rbac", () => ({ requireRole: mockRequireRole }))
vi.mock("@/lib/quality/store", () => ({
  refreshEventQuality: mockRefresh,
  refreshAllQuality: mockRefreshAll,
}))
vi.mock("@/lib/queries/edition", () => ({
  getEditionSettings: async () => ({ year: 2027, dateStart: "2027-05-21", dateEnd: "2027-05-23" }),
}))
vi.mock("@/lib/tourinsoft/changes", () => ({
  markEditorEdited: mockMark,
  markHumanAction: mockMarkHuman,
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: mockUpdateTag }))

import {
  applyQualitySuggestions,
  dismissQualityIssues,
  rescanQuality,
  restoreQualityIssues,
} from "./quality"

const event = {
  id: "e1",
  slug: "cathedrale",
  published: true,
  titleFr: "Illumination de la cathédrale",
  descriptionFr: "<p>Une soirée.</p>",
  location: "Cathédrale",
  city: "BAYEUX",
  postalCode: "14400",
  department: "CALVADOS",
  dateStart: new Date("2027-05-21T19:00:00Z"),
  dateEnd: null,
  timeStart: "21:00",
  pricingType: "FREE",
  pricingFr: null,
  email: null,
  phone: null,
  website: "www.bayeux.fr",
  latitude: 49.2765,
  longitude: -0.7025,
  coverImage: null,
  coverImageAltFr: null,
  tourinsoftId: null,
  textsCorrectedAt: null,
}

describe("quality actions", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireRole.mockResolvedValue({ id: "u1", name: "Camille", role: "EDITOR" })
    mockPrisma.qualityIssue.findMany.mockResolvedValue([{ id: "q1", eventId: "e1" }])
  })

  it.each([
    ["dismiss", () => dismissQualityIssues(["q1"])],
    ["restore", () => restoreQualityIssues(["q1"])],
    ["apply", () => applyQualitySuggestions(["q1"])],
    ["rescan", () => rescanQuality()],
  ])("%s requires the EDITOR role before touching the DB", async (_, run) => {
    mockRequireRole.mockRejectedValue(new Error("Accès refusé"))
    await expect(run()).resolves.toEqual({ success: false, message: "Accès refusé" })
    expect(mockRequireRole).toHaveBeenCalledWith("EDITOR")
    expect(mockPrisma.qualityIssue.findMany).not.toHaveBeenCalled()
    expect(mockPrisma.qualityIssue.updateMany).not.toHaveBeenCalled()
    expect(mockRefreshAll).not.toHaveBeenCalled()
  })

  it("records who dismissed an issue, when, and why", async () => {
    const result = await dismissQualityIssues(["q1"], "  Lieu-dit connu  ")
    expect(result).toEqual({ success: true, message: "1 signalement ignoré." })
    expect(mockPrisma.qualityIssue.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["q1"] } },
      data: {
        dismissedAt: expect.any(Date),
        dismissedById: "u1",
        dismissedByName: "Camille",
        dismissNote: "Lieu-dit connu",
      },
    })
    expect(mockMarkHuman).toHaveBeenCalledWith(["e1"])
  })

  it("refuses empty or oversized selections", async () => {
    expect((await dismissQualityIssues([])).success).toBe(false)
    expect(
      (await restoreQualityIssues(Array.from({ length: 201 }, (_, i) => `q${i}`))).success
    ).toBe(false)
    expect(mockPrisma.qualityIssue.updateMany).not.toHaveBeenCalled()
  })

  it("clears the dismissal on restore", async () => {
    await restoreQualityIssues(["q1"])
    expect(mockPrisma.qualityIssue.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["q1"] } },
      data: { dismissedAt: null, dismissedById: null, dismissedByName: null, dismissNote: null },
    })
  })

  it("applies the engine's current suggestion, not a stored or client value", async () => {
    mockPrisma.qualityIssue.findMany.mockResolvedValue([
      { key: "CITY_SPELLING", field: "city", event },
      { key: "WEBSITE_INVALID", field: "website", event },
    ])
    const result = await applyQualitySuggestions(["q1", "q2"])
    expect(result).toEqual({ success: true, message: "2 corrections appliquées." })
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: { city: "Bayeux" },
    })
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: { website: "https://www.bayeux.fr" },
    })
    expect(mockRefresh).toHaveBeenCalledWith("e1")
    expect(mockUpdateTag).toHaveBeenCalledWith("events")
    // Fixed fields become the editor's, so the Tourinsoft sync keeps them.
    expect(mockMark).toHaveBeenCalledWith("e1", ["city"])
    expect(mockMark).toHaveBeenCalledWith("e1", ["website"])
  })

  it("skips titles and issues the event no longer has", async () => {
    mockPrisma.qualityIssue.findMany.mockResolvedValue([
      { key: "TITLE_UPPERCASE", field: "titleFr", event },
      { key: "CITY_SPELLING", field: "city", event: { ...event, city: "Bayeux" } },
    ])
    const result = await applyQualitySuggestions(["q1", "q2"])
    expect(result.success).toBe(false)
    expect(result.message).toBe(
      "0 correction appliquée. 2 signalements sans correction automatique."
    )
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
  })

  it("reports the rescan totals", async () => {
    mockRefreshAll.mockResolvedValue({ events: 980, issues: 3200, byCode: {} })
    expect(await rescanQuality()).toEqual({
      success: true,
      message: "Analyse terminée : 3200 signalements sur 980 événements.",
    })
  })
})
