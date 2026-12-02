import { beforeEach, describe, expect, it, vi } from "vitest"
import { AiError } from "@/lib/ai/providers/types"

const { mockPrisma, mockGenerate, mockStatus, mockRefresh, mockExpire } = vi.hoisted(() => ({
  mockPrisma: {
    event: { findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
    photo: { updateMany: vi.fn() },
    galleryPhoto: { findMany: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
    news: { findMany: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
  },
  mockGenerate: vi.fn(),
  mockStatus: vi.fn(),
  mockRefresh: vi.fn(),
  mockExpire: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/ai/alt-text", () => ({ generateAltTexts: mockGenerate }))
vi.mock("@/lib/ai/client", () => ({ AiError, getAiStatus: mockStatus }))
vi.mock("@/lib/quality/store", () => ({ refreshEventQualitySafely: mockRefresh }))
vi.mock("@/lib/revalidate-public", () => ({ expirePublicDataNow: mockExpire }))

import { fillEventAlts, fillGalleryAlts, fillMissingAlts } from "./auto-alt"

const usage = (costUsd = 0.001) => ({
  provider: "gateway",
  model: "gpt-6.1-terra",
  promptTokens: 900,
  completionTokens: 60,
  cachedTokens: 0,
  exact: true,
  costUsd,
})

const described = (fr: string, costUsd?: number) => ({
  alt: { fr, en: `${fr} (en)` },
  usage: usage(costUsd),
})

const event = (overrides: Record<string, unknown> = {}) => ({
  titleFr: "Illumination de l'abbaye",
  location: "Abbaye aux Hommes",
  city: "Caen",
  coverImage: "/media/cover.webp",
  coverImageAltFr: null,
  coverImageAltEn: null,
  coverImageAltByAi: false,
  coverImageAltFailedAt: null,
  photos: [
    { id: "p1", url: "/media/cover.webp", title: null, altFr: null, altFailedAt: null },
    { id: "p2", url: "/media/nef.webp", title: "La nef", altFr: null, altFailedAt: null },
  ],
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  mockStatus.mockReturnValue({ enabled: true })
  mockPrisma.event.updateMany.mockResolvedValue({ count: 1 })
  mockPrisma.photo.updateMany.mockResolvedValue({ count: 1 })
  mockPrisma.galleryPhoto.updateMany.mockResolvedValue({ count: 1 })
  mockExpire.mockResolvedValue(true)
})

describe("fillEventAlts", () => {
  it("describes the cover once, shares it with its photo and describes the others", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(event())
    mockGenerate
      .mockResolvedValueOnce(described("Abbaye illuminée de nuit"))
      .mockResolvedValueOnce(described("Nef baignée de lumière bleue"))

    const result = await fillEventAlts("e1", { userId: "u1" })

    expect(result).toMatchObject({ written: 2, failed: 0, stopped: null })
    expect(mockGenerate).toHaveBeenCalledTimes(2)
    expect(mockGenerate).toHaveBeenNthCalledWith(
      1,
      "/media/cover.webp",
      "Événement : Illumination de l'abbaye\nLieu : Abbaye aux Hommes\nCommune : Caen",
      expect.objectContaining({ eventId: "e1", userId: "u1" })
    )
    // A photo keeps its caption and the event's context.
    expect(mockGenerate.mock.calls[1][1]).toBe(
      "Légende de la photo : La nef\nÉvénement : Illumination de l'abbaye\nLieu : Abbaye aux Hommes\nCommune : Caen"
    )
    // The write only lands while the cover is the same and its alt still blank.
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: {
        id: "e1",
        coverImage: "/media/cover.webp",
        OR: [{ coverImageAltFr: null }, { coverImageAltFr: "" }],
      },
      data: {
        coverImageAltFr: "Abbaye illuminée de nuit",
        coverImageAltEn: "Abbaye illuminée de nuit (en)",
        coverImageAltByAi: true,
        coverImageAltFailedAt: null,
      },
    })
    expect(mockPrisma.photo.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "p1" }),
        data: expect.objectContaining({ altFr: "Abbaye illuminée de nuit", altByAi: true }),
      })
    )
    expect(mockPrisma.photo.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "p2" }),
        data: expect.objectContaining({ altFr: "Nef baignée de lumière bleue" }),
      })
    )
    expect(mockRefresh).toHaveBeenCalledWith("e1")
    expect(mockExpire).toHaveBeenCalledWith("events")
  })

  it("says when the cached pages could not be refreshed at once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    mockExpire.mockResolvedValue(false)
    mockPrisma.event.findUnique.mockResolvedValue(event({ photos: [event().photos[0]] }))
    mockGenerate.mockResolvedValue(described("Abbaye illuminée de nuit"))

    await fillEventAlts("e1")

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("revalidate window"))
    warn.mockRestore()
  })

  it("reuses an editor's cover text for the same photo, still marked as the editor's", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(
      event({ coverImageAltFr: "Le portail roman", photos: [event().photos[0]] })
    )

    await fillEventAlts("e1")

    expect(mockGenerate).not.toHaveBeenCalled()
    expect(mockPrisma.photo.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ altFr: "Le portail roman", altByAi: false }),
      })
    )
  })

  it("records the failure and stops when the AI is unavailable", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(event())
    mockGenerate.mockRejectedValue(new AiError("unavailable", "quota"))

    const result = await fillEventAlts("e1")

    expect(result).toMatchObject({ written: 0, failed: 1, stopped: "ai-unavailable" })
    expect(mockGenerate).toHaveBeenCalledTimes(1)
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: "e1", coverImage: "/media/cover.webp" },
      data: { coverImageAltFailedAt: expect.any(Date) },
    })
    // The failure is what makes the missing-alt issue show.
    expect(mockRefresh).toHaveBeenCalledWith("e1")
    expect(mockExpire).not.toHaveBeenCalled()
  })

  it("leaves a recently failed image to its next turn", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(
      event({ coverImageAltFailedAt: new Date(), photos: [] })
    )

    expect(await fillEventAlts("e1")).toMatchObject({ written: 0, failed: 0 })
    expect(mockGenerate).not.toHaveBeenCalled()
  })

  it("does nothing without an AI provider", async () => {
    mockStatus.mockReturnValue({ enabled: false })

    expect(await fillEventAlts("e1")).toMatchObject({ stopped: "ai-disabled" })
    expect(mockPrisma.event.findUnique).not.toHaveBeenCalled()
  })
})

describe("fillMissingAlts", () => {
  it("stops at the cost ceiling", async () => {
    mockPrisma.event.findMany.mockResolvedValue(
      ["e1", "e2", "e3", "e4", "e5", "e6"].map((id) => ({ id }))
    )
    mockPrisma.event.findUnique.mockResolvedValue(event({ photos: [] }))
    mockGenerate.mockResolvedValue(described("Façade éclairée", 1.5))

    const result = await fillMissingAlts({ maxCostUsd: 2, includeOthers: false })

    expect(result.stopped).toBe("cost-cap")
    expect(result.costUsd).toBeGreaterThanOrEqual(2)
    // The three workers already running finish their image, no new one starts.
    expect(mockGenerate).toHaveBeenCalledTimes(3)
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 100 }))
  })
})

describe("fillGalleryAlts", () => {
  it("publishes described photos and marks the unreached ones as missing", async () => {
    mockPrisma.galleryPhoto.findMany.mockResolvedValue([
      { id: "g1", url: "/media/g1.webp", year: 2026 },
    ])
    mockGenerate.mockResolvedValue(described("Remparts illuminés"))

    const result = await fillGalleryAlts(["g1", "g2"], { userId: "u1" })

    expect(result.written).toBe(1)
    expect(mockPrisma.galleryPhoto.updateMany).toHaveBeenCalledWith({
      where: { id: "g1", url: "/media/g1.webp", altFr: "" },
      data: {
        altFr: "Remparts illuminés",
        altEn: "Remparts illuminés (en)",
        altByAi: true,
        altFailedAt: null,
      },
    })
    expect(mockPrisma.galleryPhoto.updateMany).toHaveBeenLastCalledWith({
      where: { id: { in: ["g1", "g2"] }, altFr: "", altFailedAt: null },
      data: { altFailedAt: expect.any(Date) },
    })
    expect(mockExpire).toHaveBeenCalledWith("gallery")
  })
})
