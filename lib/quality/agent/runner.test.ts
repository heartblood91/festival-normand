import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPrisma, mockResolve } = vi.hoisted(() => ({
  mockPrisma: { qualityAgentRun: { findUnique: vi.fn(), update: vi.fn(), create: vi.fn() } },
  mockResolve: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/quality/agent/resolve", () => ({ resolveEventProposals: mockResolve }))

import { batchTotals, COST_CAP_MESSAGE, isRunAlive, processRun } from "./runner"

const usage = {
  provider: "gateway" as const,
  model: "m",
  promptTokens: 100,
  completionTokens: 10,
  cachedTokens: 0,
  exact: true,
  costUsd: 0.01,
}
const resolved = (proposals: number, notFound = 0) => ({
  proposals,
  notFound,
  usage: [usage],
  aiSkipped: 0,
  errors: [],
})

const run = (overrides = {}) => ({
  id: "run1",
  status: "RUNNING",
  workerToken: "w1",
  eventIds: ["e1", "e2", "e3", "e4"],
  processedIds: [] as string[],
  costUsd: 0,
  maxCostUsd: 1,
  heartbeatAt: new Date(),
  ...overrides,
})

describe("batchTotals", () => {
  it("adds up proposals, usage and failures", () => {
    const totals = batchTotals([
      { status: "fulfilled", value: resolved(2, 1) },
      { status: "rejected", reason: new Error("DB down") },
    ])
    expect(totals).toMatchObject({
      proposals: 2,
      notFound: 1,
      failures: 1,
      usage: { aiCalls: 1, promptTokens: 100, completionTokens: 10, costUsd: 0.01 },
      lastError: "DB down",
    })
  })
})

describe("processRun", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockResolve.mockResolvedValue(resolved(1))
  })

  it("works three events at a time and saves progress after each batch", async () => {
    mockPrisma.qualityAgentRun.findUnique
      .mockResolvedValueOnce(run())
      .mockResolvedValueOnce(run({ processedIds: ["e1", "e2", "e3"], costUsd: 0.03 }))
      .mockResolvedValueOnce(run({ processedIds: ["e1", "e2", "e3", "e4"], costUsd: 0.04 }))
    await processRun("run1", "w1")
    expect(mockResolve.mock.calls.map(([id]) => id)).toEqual(["e1", "e2", "e3", "e4"])
    expect(mockPrisma.qualityAgentRun.update.mock.calls[0][0].data).toMatchObject({
      processedIds: { push: ["e1", "e2", "e3"] },
      proposalCount: { increment: 3 },
      costUsd: { increment: 0.03 },
    })
    expect(mockPrisma.qualityAgentRun.update.mock.calls.at(-1)?.[0].data).toMatchObject({
      status: "DONE",
    })
  })

  it("stops at the spending ceiling, resumable later", async () => {
    mockPrisma.qualityAgentRun.findUnique.mockResolvedValue(run({ costUsd: 1.2 }))
    await processRun("run1", "w1")
    expect(mockResolve).not.toHaveBeenCalled()
    expect(mockPrisma.qualityAgentRun.update).toHaveBeenCalledWith({
      where: { id: "run1" },
      data: expect.objectContaining({ status: "DONE", lastError: COST_CAP_MESSAGE }),
    })
  })

  it("stops when cancelled or taken over by a resumed worker", async () => {
    mockPrisma.qualityAgentRun.findUnique.mockResolvedValueOnce(run({ status: "CANCELLED" }))
    await processRun("run1", "w1")
    mockPrisma.qualityAgentRun.findUnique.mockResolvedValueOnce(run({ workerToken: "w2" }))
    await processRun("run1", "w1")
    expect(mockResolve).not.toHaveBeenCalled()
    expect(mockPrisma.qualityAgentRun.update).not.toHaveBeenCalled()
  })
})

describe("isRunAlive", () => {
  it("treats a silent run as interrupted", () => {
    const now = Date.now()
    expect(isRunAlive({ status: "RUNNING", heartbeatAt: new Date(now - 30_000) }, now)).toBe(true)
    expect(isRunAlive({ status: "RUNNING", heartbeatAt: new Date(now - 5 * 60_000) }, now)).toBe(
      false
    )
    expect(isRunAlive({ status: "DONE", heartbeatAt: new Date(now) }, now)).toBe(false)
  })
})
