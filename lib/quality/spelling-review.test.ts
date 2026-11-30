import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPrisma, mockProofread, mockStatus, mockRefresh } = vi.hoisted(() => ({
  mockPrisma: { event: { findUnique: vi.fn(), updateMany: vi.fn() } },
  mockProofread: vi.fn(),
  mockStatus: vi.fn(),
  mockRefresh: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/ai/spelling", () => ({ proofreadEditorTexts: mockProofread }))
vi.mock("@/lib/ai/client", () => ({ getAiStatus: mockStatus }))
vi.mock("@/lib/quality/store", () => ({ refreshEventQualitySafely: mockRefresh }))

import { reviewEventSpelling } from "./spelling-review"

const texts = { titleFr: "Le chateau illuminé", descriptionFr: "<p>Une soirée.</p>" }
const corrected = { ...texts, titleFr: "Le château illuminé" }

const stored = (overrides: Record<string, unknown> = {}) => ({
  ...texts,
  tourinsoftId: null,
  textsCorrectedAt: null,
  spellingCheck: null,
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  mockStatus.mockReturnValue({ enabled: true })
  mockPrisma.event.updateMany.mockResolvedValue({ count: 1 })
  mockProofread.mockResolvedValue(corrected)
})

describe("reviewEventSpelling", () => {
  it("stores the correction next to the texts it read, without changing them", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(stored())

    expect(await reviewEventSpelling("e1", { userId: "u1" })).toBe("checked")

    expect(mockProofread).toHaveBeenCalledWith(texts, { eventId: "e1", userId: "u1" })
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: "e1", ...texts },
      data: { spellingCheck: { checked: texts, corrected, checkedAt: expect.any(String) } },
    })
    expect(mockRefresh).toHaveBeenCalledWith("e1")
  })

  it("does not read the same texts twice", async () => {
    const spellingCheck = { checked: texts, corrected, checkedAt: "2026-11-30T10:00:00.000Z" }
    mockPrisma.event.findUnique.mockResolvedValue(stored({ spellingCheck }))

    expect(await reviewEventSpelling("e1")).toBe("unchanged")
    expect(mockProofread).not.toHaveBeenCalled()
  })

  it("closes the check without a call when the editor saved the correction", async () => {
    const spellingCheck = { checked: texts, corrected, checkedAt: "2026-11-30T10:00:00.000Z" }
    mockPrisma.event.findUnique.mockResolvedValue(stored({ ...corrected, spellingCheck }))

    expect(await reviewEventSpelling("e1")).toBe("accepted")
    expect(mockProofread).not.toHaveBeenCalled()
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { spellingCheck: expect.objectContaining({ checked: corrected, corrected }) },
      })
    )
  })

  it("leaves imported texts to their automatic correction", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(stored({ tourinsoftId: "PCU1" }))

    expect(await reviewEventSpelling("e1")).toBe("import-pending")
    expect(mockProofread).not.toHaveBeenCalled()
  })

  it("drops the result when the texts changed during the call", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(stored())
    mockPrisma.event.updateMany.mockResolvedValue({ count: 0 })

    expect(await reviewEventSpelling("e1")).toBe("stale")
    expect(mockRefresh).not.toHaveBeenCalled()
  })

  it("does nothing without an AI provider", async () => {
    mockStatus.mockReturnValue({ enabled: false })

    expect(await reviewEventSpelling("e1")).toBe("ai-disabled")
    expect(mockPrisma.event.findUnique).not.toHaveBeenCalled()
  })
})
