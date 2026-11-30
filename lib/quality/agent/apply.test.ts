import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPrisma, mockMark, mockMarkHuman, mockRefresh, mockAiConfigured, mockTranslate } = vi.hoisted(() => ({
  mockPrisma: {
    event: { findUnique: vi.fn(), update: vi.fn() },
    qualityIssue: { findMany: vi.fn() },
    qualityProposal: { findMany: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
  mockMark: vi.fn(),
  mockMarkHuman: vi.fn(),
  mockRefresh: vi.fn(),
  mockAiConfigured: vi.fn(),
  mockTranslate: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/tourinsoft/changes", () => ({
  markEditorEdited: mockMark,
  markHumanAction: mockMarkHuman,
}))
vi.mock("@/lib/quality/store", () => ({
  QUALITY_EVENT_SELECT: {},
  refreshEventQuality: mockRefresh,
}))
vi.mock("@/lib/ai/client", () => ({
  isAiConfigured: mockAiConfigured,
  translateText: mockTranslate,
}))

import { acceptProposals, rejectProposals } from "./apply"
import { fieldHash } from "./resolve"

const event = {
  id: "e1",
  slug: "eglise",
  published: true,
  titleFr: "Illumination",
  descriptionFr: "Court.",
  pricingType: "UNKNOWN",
  timeStart: null,
  dateEnd: null,
  coverImageAltFr: null,
}
const editor = { id: "u1", name: "Camille" }

const proposal = (field: string, value: string, overrides = {}) => ({
  id: `p-${field}`,
  eventId: "e1",
  issueKey: "X",
  field,
  value,
  valueEn: null,
  baseHash: fieldHash(event as never, field as never),
  ...overrides,
})

describe("acceptProposals", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrisma.event.findUnique.mockResolvedValue(event)
    mockPrisma.qualityIssue.findMany.mockResolvedValue([])
    mockPrisma.$transaction.mockImplementation(async (operations: unknown[]) => operations)
    mockAiConfigured.mockReturnValue(false)
  })

  it("writes the values, locks the pricing type, hands the fields to the editor and re-checks", async () => {
    mockPrisma.qualityProposal.findMany
      .mockResolvedValueOnce([proposal("pricingType", "FREE"), proposal("timeStart", "21:00")])
      .mockResolvedValue([])
    const result = await acceptProposals(["p-pricingType", "p-timeStart"], editor)
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: { pricingType: "FREE", pricingTypeSetByEditor: true, timeStart: "21:00" },
    })
    expect(mockPrisma.qualityProposal.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["p-pricingType", "p-timeStart"] } },
      data: expect.objectContaining({ status: "ACCEPTED", decidedByName: "Camille" }),
    })
    expect(mockMark).toHaveBeenCalledWith("e1", ["pricingType", "timeStart"])
    expect(mockRefresh).toHaveBeenCalledWith("e1")
    expect(result).toMatchObject({ accepted: 2, stale: 0, events: [{ slug: "eglise" }] })
  })

  it("marks a proposal stale when its field changed since, and writes nothing", async () => {
    mockPrisma.qualityProposal.findMany
      .mockResolvedValueOnce([proposal("timeStart", "21:00", { baseHash: "old" })])
      .mockResolvedValue([])
    const result = await acceptProposals(["p-timeStart"], editor)
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
    expect(mockPrisma.qualityProposal.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["p-timeStart"] } },
      data: { status: "STALE" },
    })
    expect(mockMark).not.toHaveBeenCalled()
    expect(result).toMatchObject({ accepted: 0, stale: 1 })
  })

  it("stores a description as editor HTML with its English translation, and both alt texts", async () => {
    mockAiConfigured.mockReturnValue(true)
    mockTranslate.mockResolvedValue("<p>Candlelit visit.</p>")
    mockPrisma.qualityProposal.findMany
      .mockResolvedValueOnce([
        proposal("descriptionFr", "Visite aux chandelles."),
        proposal("coverImageAltFr", "Église illuminée", { valueEn: "Lit church" }),
      ])
      .mockResolvedValue([])
    await acceptProposals(["p-descriptionFr", "p-coverImageAltFr"], editor)
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: {
        descriptionFr: "<p>Visite aux chandelles.</p>",
        descriptionEn: "<p>Candlelit visit.</p>",
        coverImageAltFr: "Église illuminée",
        coverImageAltEn: "Lit church",
      },
    })
  })
})

describe("rejectProposals", () => {
  it("records who said no", async () => {
    mockPrisma.qualityProposal.findMany.mockResolvedValue([{ id: "p1", eventId: "e1" }])
    const result = await rejectProposals(["p1"], editor)
    expect(mockPrisma.qualityProposal.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["p1"] } },
      data: expect.objectContaining({ status: "REJECTED", decidedById: "u1" }),
    })
    expect(result).toEqual({ rejected: 1, eventIds: ["e1"] })
    // A refusal is an editor's choice too: later Tourinsoft changes wait.
    expect(mockMarkHuman).toHaveBeenCalledWith(["e1"])
  })
})
