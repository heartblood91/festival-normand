import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPrisma, mockProofread, mockStatus, mockRefresh, mockTranslate, mockExpire } =
  vi.hoisted(() => ({
    mockPrisma: {
      event: { findUnique: vi.fn(), updateMany: vi.fn() },
      news: { findUnique: vi.fn(), updateMany: vi.fn() },
    },
    mockProofread: vi.fn(),
    mockStatus: vi.fn(),
    mockRefresh: vi.fn(),
    mockTranslate: vi.fn(),
    mockExpire: vi.fn(),
  }))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/ai/spelling", () => ({ proofreadEditorTexts: mockProofread }))
vi.mock("@/lib/ai/client", () => ({ getAiStatus: mockStatus, translateText: mockTranslate }))
vi.mock("@/lib/quality/store", () => ({ refreshEventQualitySafely: mockRefresh }))
vi.mock("@/lib/revalidate-public", () => ({ expirePublicDataNow: mockExpire }))

import {
  retranslateCorrectedTexts,
  reviewEventSpelling,
  reviewNewsSpelling,
} from "./spelling-review"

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
  mockPrisma.news.updateMany.mockResolvedValue({ count: 1 })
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

describe("retranslateCorrectedTexts", () => {
  it("translates again only the corrected texts, while they are still on the event", async () => {
    mockTranslate.mockResolvedValue("The illuminated castle")
    mockExpire.mockResolvedValue(true)

    expect(await retranslateCorrectedTexts("e1", texts, corrected, { userId: "u1" })).toBe(true)

    expect(mockTranslate).toHaveBeenCalledTimes(1)
    expect(mockTranslate).toHaveBeenCalledWith("Le château illuminé", "fr", "en", {
      eventId: "e1",
      userId: "u1",
    })
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: "e1", ...corrected },
      data: { titleEn: "The illuminated castle" },
    })
    expect(mockExpire).toHaveBeenCalledWith("events")
  })

  it("keeps the English text when the translation fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    mockTranslate.mockRejectedValue(new Error("timeout"))

    expect(await retranslateCorrectedTexts("e1", texts, corrected)).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it("does nothing without AI", async () => {
    mockStatus.mockReturnValue({ enabled: false })
    expect(await retranslateCorrectedTexts("e1", texts, corrected)).toBe(false)
    expect(mockTranslate).not.toHaveBeenCalled()
  })
})

describe("reviewNewsSpelling", () => {
  const article = { titleFr: texts.titleFr, contentFr: texts.descriptionFr, spellingCheck: null }

  it("stores the correction of the title and content next to the texts it read", async () => {
    mockPrisma.news.findUnique.mockResolvedValue(article)

    expect(await reviewNewsSpelling("n1", { userId: "u1" })).toBe("checked")

    expect(mockProofread).toHaveBeenCalledWith(texts, { userId: "u1" })
    expect(mockPrisma.news.updateMany).toHaveBeenCalledWith({
      where: { id: "n1", titleFr: texts.titleFr, contentFr: texts.descriptionFr },
      data: { spellingCheck: { checked: texts, corrected, checkedAt: expect.any(String) } },
    })
  })

  it("does not read the same texts twice", async () => {
    const spellingCheck = { checked: texts, corrected, checkedAt: "2026-11-30T10:00:00.000Z" }
    mockPrisma.news.findUnique.mockResolvedValue({ ...article, spellingCheck })

    expect(await reviewNewsSpelling("n1")).toBe("unchanged")
    expect(mockProofread).not.toHaveBeenCalled()
  })
})
