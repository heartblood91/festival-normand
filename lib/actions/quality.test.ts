import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  mockPrisma,
  mockRequireRole,
  mockRefresh,
  mockRefreshAll,
  mockUpdateTag,
  mockMark,
  mockMarkHuman,
} = vi.hoisted(() => ({
  mockPrisma: {
    qualityIssue: { findMany: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
    event: { update: vi.fn(), updateMany: vi.fn() },
  },
  mockRequireRole: vi.fn(),
  mockRefresh: vi.fn(),
  mockRefreshAll: vi.fn(),
  mockUpdateTag: vi.fn(),
  mockMark: vi.fn(),
  mockMarkHuman: vi.fn(),
}))

const { mockAfter, mockAiStatus, mockCountAlts, mockFillAlts } = vi.hoisted(() => ({
  mockAfter: vi.fn(),
  mockAiStatus: vi.fn(),
  mockCountAlts: vi.fn(),
  mockFillAlts: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/rbac", () => ({ requireRole: mockRequireRole }))
vi.mock("@/lib/quality/store", () => ({
  refreshEventQuality: mockRefresh,
  refreshAllQuality: mockRefreshAll,
  loadQualityContext: async () => ({
    edition: { year: 2027, dateStart: "2027-05-21", dateEnd: "2027-05-23" },
    aiAvailable: true,
  }),
}))
vi.mock("@/lib/tourinsoft/changes", () => ({
  markEditorEdited: mockMark,
  markHumanAction: mockMarkHuman,
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: mockUpdateTag }))
vi.mock("next/server", () => ({ after: mockAfter }))
vi.mock("@/lib/ai/client", () => ({ getAiStatus: mockAiStatus }))
vi.mock("@/lib/images/auto-alt", () => ({
  countMissingAlts: mockCountAlts,
  defaultAltMaxCostUsd: () => 2,
  fillMissingAlts: mockFillAlts,
  MAX_ALT_EVENTS: 100,
}))

import {
  applyQualitySuggestions,
  applyQualitySuggestionsMatching,
  dismissQualityIssues,
  generateMissingAlts,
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
    mockRequireRole.mockResolvedValue({
      id: "u1",
      name: "Camille",
      role: "EDITOR",
      departments: [],
    })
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

  it.each([
    ["dismiss", () => dismissQualityIssues(["q-eure"])],
    ["restore", () => restoreQualityIssues(["q-eure"])],
    ["apply", () => applyQualitySuggestions(["q-eure"])],
  ])("refuses a local editor's crafted %s on another department", async (_, run) => {
    mockRequireRole.mockResolvedValue({
      id: "u2",
      name: "Lou",
      role: "EDITOR",
      departments: ["CALVADOS"],
    })
    mockPrisma.qualityIssue.count.mockResolvedValue(1)

    const result = await run()

    expect(result.success).toBe(false)
    expect(result.message).toContain("refusée")
    expect(mockPrisma.qualityIssue.count).toHaveBeenCalledWith({
      where: { id: { in: ["q-eure"] }, event: { department: { notIn: ["CALVADOS"] } } },
    })
    expect(mockPrisma.qualityIssue.updateMany).not.toHaveBeenCalled()
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
  })

  it("fixes every matching issue across pages, page by page", async () => {
    const page = (from: number, size: number) =>
      Array.from({ length: size }, (_, i) => ({
        id: `q${String(from + i).padStart(4, "0")}`,
        key: "WEBSITE_INVALID",
        field: "website",
        event: { ...event, id: `e${from + i}` },
      }))
    mockPrisma.qualityIssue.findMany
      .mockResolvedValueOnce(page(0, 200))
      .mockResolvedValueOnce(page(200, 3))
      .mockResolvedValueOnce([])

    const result = await applyQualitySuggestionsMatching({
      code: "WEBSITE_INVALID",
      department: "CALVADOS",
    })

    expect(result).toEqual({ success: true, message: "203 corrections appliquées." })
    expect(mockPrisma.event.update).toHaveBeenCalledTimes(203)
    expect(mockPrisma.qualityIssue.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          code: "WEBSITE_INVALID",
          dismissedAt: null,
          event: { department: "CALVADOS" },
          id: { gt: "q0202" },
        }),
      })
    )
  })

  it("asks for a rule before fixing across pages", async () => {
    const result = await applyQualitySuggestionsMatching({})
    expect(result.success).toBe(false)
    expect(mockPrisma.qualityIssue.findMany).not.toHaveBeenCalled()
  })

  it("applies the AI spelling correction to the French texts, only on the texts it read", async () => {
    const checked = { titleFr: "Le chateau illuminé", descriptionFr: "<p>Une soirée magique.</p>" }
    const corrected = { titleFr: "Le château illuminé", descriptionFr: checked.descriptionFr }
    const spellingCheck = { checked, corrected, checkedAt: "2026-11-30T10:00:00.000Z" }
    mockPrisma.qualityIssue.findMany.mockResolvedValue([
      {
        key: "TEXT_SPELLING",
        field: "descriptionFr",
        event: { ...event, ...checked, spellingCheck },
      },
    ])
    mockPrisma.event.updateMany.mockResolvedValue({ count: 1 })

    const result = await applyQualitySuggestions(["q1"])

    expect(result).toEqual({ success: true, message: "1 correction appliquée." })
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: "e1", ...checked },
      data: {
        ...corrected,
        spellingCheck: { checked: corrected, corrected, checkedAt: expect.any(String) },
      },
    })
    expect(mockMark).toHaveBeenCalledWith("e1", ["titleFr", "descriptionFr"])
    expect(mockRefresh).toHaveBeenCalledWith("e1")
    // The English copy is translated again after the response.
    expect(mockAfter).toHaveBeenCalledTimes(1)
  })

  it("leaves a spelling correction the editor's later edit made stale", async () => {
    const checked = { titleFr: "Le chateau illuminé", descriptionFr: "<p>Une soirée.</p>" }
    const spellingCheck = {
      checked,
      corrected: { ...checked, titleFr: "Le château illuminé" },
      checkedAt: "2026-11-30T10:00:00.000Z",
    }
    mockPrisma.qualityIssue.findMany.mockResolvedValue([
      {
        key: "TEXT_SPELLING",
        field: "descriptionFr",
        event: { ...event, ...checked, titleFr: "Le Chateau", spellingCheck },
      },
    ])

    expect((await applyQualitySuggestions(["q1"])).success).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
    expect(mockMark).not.toHaveBeenCalled()
  })

  it("reports the rescan totals", async () => {
    mockRefreshAll.mockResolvedValue({ events: 980, issues: 3200, byCode: {} })
    expect(await rescanQuality()).toEqual({
      success: true,
      message: "Analyse terminée : 3200 signalements sur 980 événements.",
    })
  })
})

describe("generateMissingAlts", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireRole.mockResolvedValue({
      id: "u1",
      name: "Camille",
      role: "EDITOR",
      departments: [],
    })
    mockAiStatus.mockReturnValue({ enabled: true, reason: null })
    mockCountAlts.mockResolvedValue({ events: 12, gallery: 3, news: 0 })
    mockFillAlts.mockResolvedValue({ written: 15, failed: 0, costUsd: 0.02, stopped: null })
  })

  it("checks the editor role before anything else", async () => {
    mockRequireRole.mockRejectedValue(new Error("Unauthorized: not authenticated"))

    const result = await generateMissingAlts()

    expect(result.success).toBe(false)
    expect(mockCountAlts).not.toHaveBeenCalled()
    expect(mockAfter).not.toHaveBeenCalled()
  })

  it("starts one batch after the response, failed images included", async () => {
    const result = await generateMissingAlts()

    expect(mockRequireRole).toHaveBeenCalledWith("EDITOR")
    expect(result).toEqual({
      success: true,
      message: expect.stringContaining("12 fiches, 3 photos de galerie"),
    })
    expect(await generateMissingAlts()).toMatchObject({ success: false })

    await mockAfter.mock.calls[0][0]()
    expect(mockFillAlts).toHaveBeenCalledWith({ userId: "u1", retryFailed: true })
    // Once finished, a new batch can start.
    expect(await generateMissingAlts()).toMatchObject({ success: true })
    await mockAfter.mock.calls[1][0]()
  })

  it("refuses the batch to a local editor", async () => {
    mockRequireRole.mockResolvedValue({
      id: "u2",
      name: "Lou",
      role: "EDITOR",
      departments: ["MANCHE"],
    })

    const result = await generateMissingAlts()

    expect(result.success).toBe(false)
    expect(mockCountAlts).not.toHaveBeenCalled()
    expect(mockAfter).not.toHaveBeenCalled()
  })

  it("says why nothing starts without AI", async () => {
    mockAiStatus.mockReturnValue({ enabled: false, reason: "AI_PROVIDER=none" })

    const result = await generateMissingAlts()

    expect(result).toEqual({
      success: false,
      message: expect.stringContaining("L'IA n'est pas disponible"),
    })
    expect(result.message).not.toContain("AI_PROVIDER")
    expect(mockAfter).not.toHaveBeenCalled()
  })
})
