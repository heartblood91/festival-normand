import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const { mockPrisma, mockRequireRole, mockAdvise, mockUpdateTag } = vi.hoisted(() => ({
  mockPrisma: {
    eventReview: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
    event: { findFirst: vi.fn() },
  },
  mockRequireRole: vi.fn(),
  mockAdvise: vi.fn(),
  mockUpdateTag: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/rbac", () => ({ requireRole: mockRequireRole }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: mockUpdateTag }))
vi.mock("@/lib/reviews/advise", () => ({ adviseOnReview: mockAdvise }))

import {
  confirmAiDecisions,
  countPendingReviews,
  deleteReview,
  getAdminReviews,
  requestReviewAdvice,
  setReviewStatus,
  setReviewsStatus,
} from "./reviews"

const editor = { id: "u1", name: "Claire", role: "EDITOR", departments: [] }
const local = { id: "u2", name: "Lou", role: "EDITOR", departments: ["ORNE"] }

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("AI_PROVIDER", "openrouter")
  vi.stubEnv("OPENROUTER_API_KEY", "test-key")
  mockRequireRole.mockResolvedValue(editor)
  mockPrisma.eventReview.findMany.mockResolvedValue([{ event: { slug: "chateau-canon" } }])
  mockPrisma.eventReview.groupBy.mockResolvedValue([])
  mockPrisma.eventReview.count.mockResolvedValue(0)
  mockPrisma.eventReview.updateMany.mockResolvedValue({ count: 1 })
  mockPrisma.eventReview.delete.mockResolvedValue({ event: { slug: "chateau-canon" } })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("review actions", () => {
  it("requires an editor before touching the database or the AI", async () => {
    mockRequireRole.mockRejectedValue(new Error("Forbidden"))

    await expect(getAdminReviews({ status: "PENDING", page: 1 })).rejects.toThrow("Forbidden")
    expect((await setReviewStatus("r1", "APPROVED")).success).toBe(false)
    expect((await confirmAiDecisions(["r1"])).success).toBe(false)
    expect((await deleteReview("r1")).success).toBe(false)
    expect((await requestReviewAdvice("r1")).success).toBe(false)
    expect(mockPrisma.eventReview.updateMany).not.toHaveBeenCalled()
    expect(mockPrisma.eventReview.delete).not.toHaveBeenCalled()
    expect(mockAdvise).not.toHaveBeenCalled()
  })

  it("lists one status with the count of every status", async () => {
    mockPrisma.eventReview.findMany.mockResolvedValue([])
    mockPrisma.eventReview.groupBy.mockResolvedValue([
      { status: "PENDING", _count: { _all: 3 } },
      { status: "APPROVED", _count: { _all: 7 } },
    ])

    const data = await getAdminReviews({ status: "PENDING", page: 1 })
    expect(data.totals).toEqual({ PENDING: 3, APPROVED: 7, REJECTED: 0 })
    expect(data.aiConfigured).toBe(true)
    expect(mockPrisma.eventReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } })
    )
  })

  it("searches the text, the author and the event, with the other filters", async () => {
    mockPrisma.eventReview.findMany.mockResolvedValue([])
    await getAdminReviews({
      status: "ALL",
      q: "  canon ",
      decidedBy: "AI",
      department: "CALVADOS",
      from: "2026-07-01",
      page: 2,
    })
    const { where, skip } = mockPrisma.eventReview.findMany.mock.calls[0][0]
    expect(skip).toBe(50)
    expect(where.status).toBeUndefined()
    expect(where.AND).toEqual(
      expect.arrayContaining([
        { event: { department: "CALVADOS" } },
        { decidedBy: "AI" },
        {
          OR: [
            { comment: { contains: "canon", mode: "insensitive" } },
            { authorName: { contains: "canon", mode: "insensitive" } },
            { event: { titleFr: { contains: "canon", mode: "insensitive" } } },
          ],
        },
        { createdAt: { gte: new Date("2026-06-30T22:00:00Z") } },
      ])
    )
  })

  it("records the editor who publishes, overriding the AI", async () => {
    const result = await setReviewStatus("r1", "APPROVED")
    expect(result).toEqual({ success: true, message: "Avis publié." })
    expect(mockPrisma.eventReview.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["r1"] } },
      data: {
        status: "APPROVED",
        moderatedAt: expect.any(Date),
        decidedBy: "EDITOR",
        decidedById: "u1",
        decidedByName: "Claire",
      },
    })
    expect(mockUpdateTag).toHaveBeenCalledWith("reviews")
  })

  it("clears the decision when a review goes back to pending", async () => {
    await setReviewStatus("r1", "PENDING")
    expect(mockPrisma.eventReview.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: "PENDING",
          moderatedAt: null,
          decidedBy: null,
          decidedById: null,
          decidedByName: null,
        },
      })
    )
  })

  it("unpublishes a selection in bulk", async () => {
    mockPrisma.eventReview.updateMany.mockResolvedValue({ count: 3 })
    const result = await setReviewsStatus(["r1", "r2", "r3"], "REJECTED")
    expect(result).toEqual({ success: true, message: "3 avis refusés." })
  })

  it("rejects an unknown status or a malformed selection", async () => {
    expect((await setReviewStatus("r1", "SPAM" as never)).success).toBe(false)
    expect((await setReviewsStatus([], "APPROVED")).success).toBe(false)
    expect((await setReviewsStatus(Array(201).fill("r"), "APPROVED")).success).toBe(false)
    expect(mockPrisma.eventReview.updateMany).not.toHaveBeenCalled()
  })

  it("confirms only the decisions the AI took", async () => {
    mockPrisma.eventReview.updateMany.mockResolvedValue({ count: 2 })
    const result = await confirmAiDecisions(["r1", "r2", "r3"])
    expect(result.success).toBe(true)
    expect(mockPrisma.eventReview.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["r1", "r2", "r3"] }, decidedBy: "AI", status: { not: "PENDING" } },
      data: expect.objectContaining({ decidedBy: "EDITOR", decidedById: "u1" }),
    })
  })

  it("asks the AI again only when it is available, without deciding", async () => {
    mockAdvise.mockResolvedValue("advised")
    expect((await requestReviewAdvice("r1")).success).toBe(true)
    expect(mockAdvise).toHaveBeenCalledWith("r1")

    vi.stubEnv("AI_PROVIDER", "off")
    mockAdvise.mockClear()
    const off = await requestReviewAdvice("r1")
    expect(off.success).toBe(false)
    expect(off.message).not.toMatch(/openrouter|codex|terra/i)
    expect(mockAdvise).not.toHaveBeenCalled()
  })
})

describe("local editors", () => {
  beforeEach(() => {
    mockRequireRole.mockResolvedValue(local)
  })

  it("only see and count the reviews of their departments", async () => {
    mockPrisma.eventReview.findMany.mockResolvedValue([])
    await getAdminReviews({ status: "PENDING", department: "EURE", page: 1 })
    expect(mockPrisma.eventReview.findMany.mock.calls[0][0].where.AND).toContainEqual({
      event: { department: { in: [] } },
    })
    await countPendingReviews()
    expect(mockPrisma.eventReview.count).toHaveBeenCalledWith({
      where: { status: "PENDING", event: { department: { in: ["ORNE"] } } },
    })
  })

  it("cannot publish, confirm, delete or re-check another department's review", async () => {
    mockPrisma.eventReview.count.mockResolvedValue(1)
    for (const result of [
      await setReviewsStatus(["r-eure"], "APPROVED"),
      await confirmAiDecisions(["r-eure"]),
      await deleteReview("r-eure"),
      await requestReviewAdvice("r-eure"),
    ]) {
      expect(result.success).toBe(false)
      expect(result.message).toMatch(/département/)
    }
    expect(mockPrisma.eventReview.count).toHaveBeenCalledWith({
      where: { id: { in: ["r-eure"] }, event: { department: { notIn: ["ORNE"] } } },
    })
    expect(mockPrisma.eventReview.updateMany).not.toHaveBeenCalled()
    expect(mockPrisma.eventReview.delete).not.toHaveBeenCalled()
    expect(mockAdvise).not.toHaveBeenCalled()
  })
})
