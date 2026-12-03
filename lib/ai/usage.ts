import { prisma } from "@/lib/prisma"
import type { AiFeature } from "./features"

/** Who and what an AI call was for; every call carries a feature. */
export type AiUsageContext = {
  feature: AiFeature
  eventId?: string | null
  runId?: string | null
  userId?: string | null
}

export type AiUsageEntry = AiUsageContext & {
  provider: string
  model: string
  inputTokens: number
  outputTokens: number
  cachedTokens: number
  exact: boolean
  costUsd: number
  durationMs: number
  success: boolean
  errorKind?: string | null
}

/** Writes one line of the register; a register failure never breaks the feature. */
export const recordAiUsage = async (entry: AiUsageEntry): Promise<void> => {
  try {
    await prisma.aiUsage.create({
      data: {
        feature: entry.feature,
        provider: entry.provider,
        model: entry.model,
        inputTokens: entry.inputTokens,
        outputTokens: entry.outputTokens,
        cachedTokens: entry.cachedTokens,
        exact: entry.exact,
        costUsd: entry.costUsd,
        durationMs: entry.durationMs,
        success: entry.success,
        errorKind: entry.errorKind ?? null,
        eventId: entry.eventId ?? null,
        runId: entry.runId ?? null,
        userId: entry.userId ?? null,
      },
    })
  } catch (error) {
    console.error("AI usage not recorded:", error instanceof Error ? error.message : error)
  }
}
