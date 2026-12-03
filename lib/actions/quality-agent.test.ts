import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const mocks = vi.hoisted(() => ({
  prisma: {
    qualityProposal: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
    qualityAgentRun: { findFirst: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    $queryRaw: vi.fn(),
  },
  requireRole: vi.fn(),
  after: vi.fn(),
  runForEvent: vi.fn(),
  createRun: vi.fn(),
  processRun: vi.fn(),
  reviveRun: vi.fn(),
  acceptProposals: vi.fn(),
  rejectProposals: vi.fn(),
  expirePublicData: vi.fn(),
  revalidatePublic: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }))
vi.mock("@/lib/rbac", () => ({ requireRole: mocks.requireRole }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/server", () => ({ after: mocks.after }))
vi.mock("@/lib/revalidate-public", () => ({
  expirePublicData: mocks.expirePublicData,
  revalidatePublic: mocks.revalidatePublic,
}))
vi.mock("@/lib/quality/agent/apply", () => ({
  acceptProposals: mocks.acceptProposals,
  rejectProposals: mocks.rejectProposals,
}))
vi.mock("@/lib/quality/agent/runner", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/quality/agent/runner")>()),
  runForEvent: mocks.runForEvent,
  createRun: mocks.createRun,
  processRun: mocks.processRun,
  reviveRun: mocks.reviveRun,
}))

import {
  acceptConfidentProposalsAction,
  acceptProposalsAction,
  cancelAgentRun,
  getEventProposals,
  proposeForEvent,
  rejectProposalsAction,
  resumeAgentRun,
  startAgentRun,
} from "./quality-agent"

const editor = { id: "u1", name: "Camille", role: "EDITOR", departments: [] }
const usage = { aiCalls: 1, promptTokens: 900, completionTokens: 120, costUsd: 0.0021 }

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("AI_PROVIDER", "openrouter")
  vi.stubEnv("OPENROUTER_API_KEY", "test-key")
  mocks.requireRole.mockResolvedValue(editor)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("quality agent actions", () => {
  it("requires an editor before reading, searching or writing", async () => {
    mocks.requireRole.mockRejectedValue(new Error("Forbidden"))

    await expect(getEventProposals("e1")).rejects.toThrow("Forbidden")
    expect((await proposeForEvent("e1")).success).toBe(false)
    expect((await startAgentRun({})).success).toBe(false)
    expect((await cancelAgentRun("r1")).success).toBe(false)
    expect((await resumeAgentRun("r1")).success).toBe(false)
    expect((await acceptProposalsAction(["p1"])).success).toBe(false)
    expect((await rejectProposalsAction(["p1"])).success).toBe(false)
    expect(mocks.runForEvent).not.toHaveBeenCalled()
    expect(mocks.createRun).not.toHaveBeenCalled()
    expect(mocks.acceptProposals).not.toHaveBeenCalled()
    expect(mocks.rejectProposals).not.toHaveBeenCalled()
    expect(mocks.prisma.qualityAgentRun.updateMany).not.toHaveBeenCalled()
  })

  it("lists open proposals in form order", async () => {
    mocks.prisma.qualityProposal.findMany.mockResolvedValue([
      { id: "p2", field: "website" },
      { id: "p1", field: "city" },
    ])
    expect((await getEventProposals("e1")).map((proposal) => proposal.id)).toEqual(["p1", "p2"])
  })

  it("reports what a one-event search found and what it cost", async () => {
    mocks.runForEvent.mockResolvedValue({
      result: { proposals: 2, notFound: 1, aiSkipped: 0, errors: [], usage: [] },
      totals: { usage },
    })
    const result = await proposeForEvent("e1")
    expect(mocks.runForEvent).toHaveBeenCalledWith("e1", editor)
    expect(result.success).toBe(true)
    expect(result.message).toContain("2 propositions, 1 valeur introuvable")
    expect(result.message).toContain("1 appel IA")
  })

  it("explains that the AI part is off without a provider", async () => {
    mocks.runForEvent.mockResolvedValue({
      result: { proposals: 1, notFound: 0, aiSkipped: 3, errors: [], usage: [] },
      totals: { usage: { ...usage, aiCalls: 0, costUsd: 0 } },
    })
    const { message } = await proposeForEvent("e1")
    expect(message).toContain("L'IA n'est pas disponible sur ce serveur")
    expect(message).not.toContain("..")
    expect(message).not.toContain("appel")
  })

  it("starts a background run over the events still to search", async () => {
    mocks.prisma.qualityAgentRun.findFirst.mockResolvedValue(null)
    mocks.prisma.$queryRaw.mockResolvedValue([{ id: "e1" }, { id: "e2" }])
    mocks.createRun.mockResolvedValue({ id: "r1", workerToken: "t1" })

    const result = await startAgentRun({ department: "CALVADOS" })
    expect(result).toMatchObject({ success: true, runId: "r1" })
    expect(mocks.createRun).toHaveBeenCalledWith(["e1", "e2"], editor)
    expect(mocks.after).toHaveBeenCalledOnce()
    await mocks.after.mock.calls[0][0]()
    expect(mocks.processRun).toHaveBeenCalledWith("r1", "t1")
  })

  it("refuses a second run while one is alive", async () => {
    mocks.prisma.qualityAgentRun.findFirst.mockResolvedValue({
      id: "r0",
      status: "RUNNING",
      heartbeatAt: new Date(),
    })
    const result = await startAgentRun({})
    expect(result).toMatchObject({ success: false, runId: "r0" })
    expect(mocks.createRun).not.toHaveBeenCalled()
  })

  it("only searches the official communes list without a key", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "")
    mocks.prisma.qualityAgentRun.findFirst.mockResolvedValue(null)
    mocks.prisma.$queryRaw.mockResolvedValue([])

    expect((await startAgentRun({ code: "TIME_MISSING" })).success).toBe(false)
    expect(mocks.prisma.$queryRaw).not.toHaveBeenCalled()

    await startAgentRun({})
    const values = mocks.prisma.$queryRaw.mock.calls[0].slice(1).flat(Infinity).join(" ")
    expect(values).not.toContain("TIME_MISSING")
  })

  it("resumes a capped run with a fresh spending ceiling", async () => {
    mocks.prisma.qualityAgentRun.findUnique.mockResolvedValue({
      id: "r1",
      batch: true,
      status: "DONE",
      heartbeatAt: new Date(),
      eventIds: ["e1", "e2"],
      processedIds: ["e1"],
      costUsd: 2.01,
      maxCostUsd: 2,
    })
    mocks.reviveRun.mockResolvedValue({ id: "r1", workerToken: "t2" })

    expect((await resumeAgentRun("r1")).success).toBe(true)
    expect(mocks.reviveRun).toHaveBeenCalledWith("r1", 4.01)
    await mocks.after.mock.calls[0][0]()
    expect(mocks.processRun).toHaveBeenCalledWith("r1", "t2")
  })

  it("does not resume a live or finished run", async () => {
    const run = { id: "r1", batch: true, heartbeatAt: new Date(), costUsd: 0, maxCostUsd: 2 }
    mocks.prisma.qualityAgentRun.findUnique.mockResolvedValueOnce({
      ...run,
      status: "RUNNING",
      eventIds: ["e1"],
      processedIds: [],
    })
    expect((await resumeAgentRun("r1")).success).toBe(false)
    mocks.prisma.qualityAgentRun.findUnique.mockResolvedValueOnce({
      ...run,
      status: "DONE",
      eventIds: ["e1"],
      processedIds: ["e1"],
    })
    expect((await resumeAgentRun("r1")).success).toBe(false)
    expect(mocks.reviveRun).not.toHaveBeenCalled()
  })

  it("refreshes the public pages of published events after a validation", async () => {
    mocks.acceptProposals.mockResolvedValue({
      accepted: 2,
      stale: 1,
      events: [
        { id: "e1", slug: "chateau-canon", published: true },
        { id: "e2", slug: "brouillon", published: false },
      ],
    })
    const result = await acceptProposalsAction(["p1", "p2", "p3"])
    expect(mocks.acceptProposals).toHaveBeenCalledWith(["p1", "p2", "p3"], editor)
    expect(result.success).toBe(true)
    expect(result.message).toContain("2 propositions validées")
    expect(result.message).toContain("1 proposition périmée")
    expect(mocks.expirePublicData).toHaveBeenCalledWith("events")
    expect(mocks.revalidatePublic).toHaveBeenCalledWith(
      "/evenements",
      "/evenement/chateau-canon",
      "/"
    )
  })

  it("refuses an empty or oversized selection", async () => {
    expect((await acceptProposalsAction([])).success).toBe(false)
    expect(
      (await rejectProposalsAction(Array.from({ length: 201 }, (_, i) => `p${i}`))).success
    ).toBe(false)
    expect(mocks.acceptProposals).not.toHaveBeenCalled()
    expect(mocks.rejectProposals).not.toHaveBeenCalled()
  })

  it("rejects proposals without touching the event", async () => {
    mocks.rejectProposals.mockResolvedValue({ rejected: 1, eventIds: ["e1"] })
    expect(await rejectProposalsAction(["p1"])).toEqual({
      success: true,
      message: "1 proposition écartée.",
    })
    expect(mocks.revalidatePublic).not.toHaveBeenCalled()
  })
})

describe("acceptConfidentProposalsAction", () => {
  beforeEach(() => {
    mocks.prisma.qualityProposal.count.mockResolvedValue(0)
    mocks.acceptProposals.mockResolvedValue({ accepted: 1, stale: 0, events: [] })
  })

  it("validates only the listed proposals still open with a high confidence", async () => {
    mocks.prisma.qualityProposal.findMany.mockResolvedValue([{ id: "p-sure" }])
    const result = await acceptConfidentProposalsAction(["p-sure", "p-doubt"])
    expect(mocks.prisma.qualityProposal.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["p-sure", "p-doubt"] }, status: "PROPOSED", confidence: { gte: 0.8 } },
      select: { id: true },
    })
    expect(mocks.acceptProposals).toHaveBeenCalledWith(["p-sure"], editor)
    expect(result.success).toBe(true)
  })

  it("writes nothing when none of them is confident enough", async () => {
    mocks.prisma.qualityProposal.findMany.mockResolvedValue([])
    const result = await acceptConfidentProposalsAction(["p-doubt"])
    expect(result).toEqual({
      success: false,
      message: "Aucune proposition à confiance élevée à valider.",
    })
    expect(mocks.acceptProposals).not.toHaveBeenCalled()
  })
})

describe("local editors", () => {
  beforeEach(() => {
    mocks.requireRole.mockResolvedValue({
      id: "u2",
      name: "Lou",
      role: "EDITOR",
      departments: ["ORNE"],
    })
  })

  it.each([
    ["accept", () => acceptProposalsAction(["p-eure"])],
    ["reject", () => rejectProposalsAction(["p-eure"])],
    ["bulk accept", () => acceptConfidentProposalsAction(["p-eure"])],
  ])("refuses a crafted %s of another department's proposal", async (_, run) => {
    mocks.prisma.qualityProposal.count.mockResolvedValue(1)
    const result = await run()
    expect(result.success).toBe(false)
    expect(mocks.prisma.qualityProposal.count).toHaveBeenCalledWith({
      where: { id: { in: ["p-eure"] }, event: { department: { notIn: ["ORNE"] } } },
    })
    expect(mocks.acceptProposals).not.toHaveBeenCalled()
    expect(mocks.rejectProposals).not.toHaveBeenCalled()
  })

  it("keeps batch runs for national editors", async () => {
    expect((await startAgentRun({})).success).toBe(false)
    expect((await cancelAgentRun("r1")).success).toBe(false)
    expect((await resumeAgentRun("r1")).success).toBe(false)
    expect(mocks.createRun).not.toHaveBeenCalled()
    expect(mocks.prisma.qualityAgentRun.updateMany).not.toHaveBeenCalled()
  })
})
