import { randomUUID } from "node:crypto"
import type { QualityAgentRun } from "@prisma/client"
import type { ChatUsage } from "@/lib/ai/client"
import { prisma } from "@/lib/prisma"
import { resolveEventProposals, type ResolveResult } from "@/lib/quality/agent/resolve"

// Not "use server": the guarded actions start runs, `after()` keeps them going.

/** Events one run may visit: a run is a review batch, not a full rescan. */
export const MAX_RUN_EVENTS = 100
/** Events searched at once: the organiser sites and the AI provider are not hammered. */
export const RUN_CONCURRENCY = 3
/** Ceiling of one run in USD (public API equivalent); QUALITY_AGENT_MAX_COST_USD overrides it. */
export const defaultMaxCostUsd = () => {
  const value = Number(process.env.QUALITY_AGENT_MAX_COST_USD)
  return Number.isFinite(value) && value > 0 ? value : 2
}
// A process that stops beating for this long has died (deploy, crash): it can be resumed.
const STALE_HEARTBEAT_MS = 2 * 60 * 1000

export const COST_CAP_MESSAGE = "Plafond de dépense atteint : relancez pour continuer."

export const isRunAlive = (
  run: Pick<QualityAgentRun, "status" | "heartbeatAt">,
  now = Date.now()
) => run.status === "RUNNING" && now - run.heartbeatAt.getTime() < STALE_HEARTBEAT_MS

type Editor = { id: string; name: string }

export const createRun = (
  eventIds: string[],
  editor: Editor,
  { batch = true, maxCostUsd = defaultMaxCostUsd() }: { batch?: boolean; maxCostUsd?: number } = {}
) =>
  prisma.qualityAgentRun.create({
    data: {
      batch,
      eventIds: eventIds.slice(0, MAX_RUN_EVENTS),
      maxCostUsd,
      startedById: editor.id,
      startedByName: editor.name,
      workerToken: randomUUID(),
    },
  })

const sumUsage = (usage: ChatUsage[]) => ({
  aiCalls: usage.length,
  promptTokens: usage.reduce((total, entry) => total + entry.promptTokens, 0),
  completionTokens: usage.reduce((total, entry) => total + entry.completionTokens, 0),
  costUsd: usage.reduce((total, entry) => total + entry.costUsd, 0),
})

/** Counters a batch adds to its run. */
export const batchTotals = (results: PromiseSettledResult<ResolveResult>[]) => {
  const done = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []))
  const failures = results.length - done.length
  const usage = sumUsage(done.flatMap((result) => result.usage))
  const errors = [
    ...results.flatMap((result) =>
      result.status === "rejected"
        ? [result.reason instanceof Error ? result.reason.message : "erreur inconnue"]
        : []
    ),
    ...done.flatMap((result) => result.errors),
  ]
  return {
    proposals: done.reduce((total, result) => total + result.proposals, 0),
    notFound: done.reduce((total, result) => total + result.notFound, 0),
    failures: failures + done.filter((result) => result.errors.length).length,
    usage,
    model: done.flatMap((result) => result.usage)[0]?.model,
    lastError: errors.at(-1)?.slice(0, 300),
  }
}

const finish = (runId: string, status: "DONE" | "FAILED", lastError?: string) =>
  prisma.qualityAgentRun.update({
    where: { id: runId },
    data: { status, finishedAt: new Date(), ...(lastError ? { lastError } : {}) },
  })

/**
 * Works through a run a few events at a time. Progress is saved after every
 * batch, so a cancelled, capped or interrupted run resumes where it stopped and
 * events already searched are skipped. Stops when the run is cancelled, taken
 * over by a resume (another worker token) or over its spending ceiling.
 */
export const processRun = async (runId: string, workerToken: string) => {
  try {
    for (;;) {
      const run = await prisma.qualityAgentRun.findUnique({ where: { id: runId } })
      if (!run || run.status !== "RUNNING" || run.workerToken !== workerToken) return
      if (run.costUsd >= run.maxCostUsd) {
        await finish(runId, "DONE", COST_CAP_MESSAGE)
        return
      }
      const processed = new Set(run.processedIds)
      const batch = run.eventIds.filter((id) => !processed.has(id)).slice(0, RUN_CONCURRENCY)
      if (!batch.length) {
        await finish(runId, "DONE")
        return
      }
      const results = await Promise.allSettled(
        batch.map((eventId) => resolveEventProposals(eventId, { runId }))
      )
      const totals = batchTotals(results)
      await prisma.qualityAgentRun.update({
        where: { id: runId },
        data: {
          processedIds: { push: batch },
          proposalCount: { increment: totals.proposals },
          notFoundCount: { increment: totals.notFound },
          failureCount: { increment: totals.failures },
          aiCalls: { increment: totals.usage.aiCalls },
          promptTokens: { increment: totals.usage.promptTokens },
          completionTokens: { increment: totals.usage.completionTokens },
          costUsd: { increment: totals.usage.costUsd },
          heartbeatAt: new Date(),
          ...(totals.model ? { model: totals.model } : {}),
          ...(totals.lastError ? { lastError: totals.lastError } : {}),
        },
      })
    }
  } catch (error) {
    console.error(`Quality agent run ${runId} failed:`, error)
    await finish(runId, "FAILED", error instanceof Error ? error.message.slice(0, 300) : undefined)
  }
}

/** Takes a stopped or dead run back: a new worker token retires any old loop. */
export const reviveRun = (runId: string, maxCostUsd?: number) =>
  prisma.qualityAgentRun.update({
    where: { id: runId },
    data: {
      ...(maxCostUsd ? { maxCostUsd } : {}),
      status: "RUNNING",
      finishedAt: null,
      lastError: null,
      heartbeatAt: new Date(),
      workerToken: randomUUID(),
    },
  })

/** A per-event search, logged as a one-event run for the spending record. */
export const runForEvent = async (eventId: string, editor: Editor) => {
  const run = await createRun([eventId], editor, { batch: false })
  const results = await Promise.allSettled([
    resolveEventProposals(eventId, { runId: run.id, retryNotFound: true }),
  ])
  const totals = batchTotals(results)
  await prisma.qualityAgentRun.update({
    where: { id: run.id },
    data: {
      status: results[0].status === "fulfilled" ? "DONE" : "FAILED",
      processedIds: [eventId],
      proposalCount: totals.proposals,
      notFoundCount: totals.notFound,
      failureCount: totals.failures,
      ...totals.usage,
      model: totals.model ?? null,
      lastError: totals.lastError ?? null,
      finishedAt: new Date(),
    },
  })
  return { result: results[0].status === "fulfilled" ? results[0].value : null, totals }
}
