import { describe, it, expect, vi, beforeEach } from "vitest"
import { Prisma } from "@prisma/client"

const { mockPrisma } = vi.hoisted(() => {
  const mockPrisma = {
    event: { findUnique: vi.fn(), findMany: vi.fn() },
    qualityIssue: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    qualityProposal: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  }
  mockPrisma.$transaction.mockImplementation((run: (tx: unknown) => unknown) => run(mockPrisma))
  return { mockPrisma }
})

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/queries/edition", () => ({
  getEditionSettings: async () => ({
    year: 2027,
    dateStart: "2027-05-21",
    dateEnd: "2027-05-23",
    bilanFrom: null,
  }),
}))

import { refreshAllQuality, refreshEventQuality, refreshEventQualitySafely } from "./store"

const event = {
  id: "e1",
  titleFr: "Illumination de la cathédrale",
  descriptionFr:
    "<p>La cathédrale Notre-Dame s'illumine pour une soirée de visite guidée, de musique et de lumières.</p>",
  location: "Cathédrale Notre-Dame",
  city: "BAYEUX",
  postalCode: "14400",
  department: "CALVADOS",
  dateStart: new Date("2027-05-21T19:00:00Z"),
  dateEnd: null,
  timeStart: "21:00",
  pricingType: "FREE",
  pricingFr: null,
  email: "contact@bayeux.fr",
  phone: null,
  website: null,
  latitude: 49.2765,
  longitude: -0.7025,
  coverImage: "events/cathedrale.jpg",
  coverImageAltFr: "La cathédrale illuminée",
  tourinsoftId: null,
  textsCorrectedAt: null,
}

describe("refreshEventQuality", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrisma.event.findUnique.mockResolvedValue(event)
    mockPrisma.event.findMany.mockResolvedValue([])
    mockPrisma.qualityIssue.findMany.mockResolvedValue([])
  })

  it("stores each detected issue with a hash of the checked value", async () => {
    await refreshEventQuality("e1")
    expect(mockPrisma.qualityIssue.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventId: "e1",
        key: "CITY_SPELLING",
        severity: "WARNING",
        suggestion: "Bayeux",
        valueHash: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    })
  })

  it("removes issues that are no longer detected", async () => {
    await refreshEventQuality("e1")
    expect(mockPrisma.qualityIssue.deleteMany).toHaveBeenCalledWith({
      where: { eventId: "e1", key: { notIn: ["CITY_SPELLING"] } },
    })
  })

  it("marks the open proposals of a fixed issue as stale, so they leave the open totals", async () => {
    await refreshEventQuality("e1")
    expect(mockPrisma.qualityProposal.updateMany).toHaveBeenCalledWith({
      where: {
        eventId: "e1",
        issueKey: { notIn: ["CITY_SPELLING"] },
        status: { in: ["PROPOSED", "NOT_FOUND"] },
      },
      data: { status: "STALE" },
    })
  })

  const storedHash = async () => {
    await refreshEventQuality("e1")
    const hash = mockPrisma.qualityIssue.create.mock.calls[0][0].data.valueHash
    vi.clearAllMocks()
    mockPrisma.event.findMany.mockResolvedValue([])
    return hash
  }

  it("keeps a dismissal while the value is unchanged", async () => {
    const valueHash = await storedHash()
    mockPrisma.qualityIssue.findMany.mockResolvedValue([
      { id: "q1", key: "CITY_SPELLING", valueHash, dismissedAt: new Date() },
    ])
    await refreshEventQuality("e1")
    const data = mockPrisma.qualityIssue.update.mock.calls[0][0].data
    expect(data).not.toHaveProperty("dismissedAt")
  })

  it("reopens a dismissed issue when the value changes", async () => {
    await storedHash()
    mockPrisma.qualityIssue.findMany.mockResolvedValue([
      { id: "q1", key: "CITY_SPELLING", valueHash: "old", dismissedAt: new Date() },
    ])
    await refreshEventQuality("e1")
    expect(mockPrisma.qualityIssue.update).toHaveBeenCalledWith({
      where: { id: "q1" },
      data: expect.objectContaining({ dismissedAt: null, dismissNote: null }),
    })
  })

  it("flags both sides of a duplicate and clears stale partners", async () => {
    mockPrisma.event.findMany.mockResolvedValue([{ ...event, id: "e2", titleFr: "Concert" }])
    mockPrisma.qualityIssue.findUnique.mockResolvedValue(null)
    await refreshEventQuality("e1")
    expect(mockPrisma.qualityIssue.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ eventId: "e1", key: "DUPLICATE:e2", relatedEventId: "e2" }),
    })
    expect(mockPrisma.qualityIssue.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ eventId: "e2", key: "DUPLICATE:e1", relatedEventId: "e1" }),
    })
    expect(mockPrisma.qualityIssue.deleteMany).toHaveBeenCalledWith({
      where: { key: "DUPLICATE:e1", eventId: { notIn: ["e2"] } },
    })
  })

  it("never throws from the safe variant", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    mockPrisma.event.findUnique.mockRejectedValue(new Error("db down"))
    await expect(refreshEventQualitySafely("e1")).resolves.toBeUndefined()
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })
})

describe("refreshAllQuality", () => {
  it("counts issues per rule", async () => {
    vi.clearAllMocks()
    mockPrisma.event.findMany.mockResolvedValue([event, { ...event, id: "e2", city: "Bayeux" }])
    mockPrisma.qualityIssue.findMany.mockResolvedValue([])
    const result = await refreshAllQuality()
    expect(result).toEqual({
      events: 2,
      issues: 3,
      byCode: { CITY_SPELLING: 1, DUPLICATE: 2 },
    })
  })

  it("skips an event deleted during the scan instead of failing the whole run", async () => {
    vi.clearAllMocks()
    mockPrisma.event.findMany.mockResolvedValue([event, { ...event, id: "e2", city: "Bayeux" }])
    mockPrisma.qualityIssue.findMany.mockResolvedValue([])
    mockPrisma.qualityIssue.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("foreign key", {
        code: "P2003",
        clientVersion: "7",
      })
    )
    const result = await refreshAllQuality()
    expect(result).toEqual({ events: 1, issues: 1, byCode: { DUPLICATE: 1 } })
  })

  it("still fails on other database errors", async () => {
    vi.clearAllMocks()
    mockPrisma.event.findMany.mockResolvedValue([event])
    mockPrisma.qualityIssue.findMany.mockResolvedValue([])
    mockPrisma.qualityIssue.create.mockRejectedValueOnce(new Error("db down"))
    await expect(refreshAllQuality()).rejects.toThrow("db down")
  })
})
