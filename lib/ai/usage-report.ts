import { Prisma } from "@prisma/client"
import { csvNumber, toCsv } from "@/lib/csv"
import { prisma } from "@/lib/prisma"
import { featureLabel } from "./features"
import { priceFor, USD_TO_EUR } from "./pricing"

// Not "use server": the admin page and the guarded CSV route read it.

export const REPORT_MONTHS = 12
export const PROJECTION_DAYS = 30

export type UsageTotals = {
  calls: number
  failures: number
  /** Calls whose tokens were estimated from the text length. */
  estimated: number
  inputTokens: number
  outputTokens: number
  cachedTokens: number
  costUsd: number
}

export type UsageGroup = UsageTotals & {
  month: string
  feature: string
  provider: string
  model: string
}

export const EMPTY_TOTALS: UsageTotals = {
  calls: 0,
  failures: 0,
  estimated: 0,
  inputTokens: 0,
  outputTokens: 0,
  cachedTokens: 0,
  costUsd: 0,
}

const add = (total: UsageTotals, group: UsageTotals): UsageTotals => ({
  calls: total.calls + group.calls,
  failures: total.failures + group.failures,
  estimated: total.estimated + group.estimated,
  inputTokens: total.inputTokens + group.inputTokens,
  outputTokens: total.outputTokens + group.outputTokens,
  cachedTokens: total.cachedTokens + group.cachedTokens,
  costUsd: total.costUsd + group.costUsd,
})

const sumBy = <K extends string>(groups: UsageGroup[], key: (group: UsageGroup) => K) => {
  const totals = new Map<K, UsageTotals>()
  for (const group of groups) {
    totals.set(key(group), add(totals.get(key(group)) ?? EMPTY_TOTALS, group))
  }
  return totals
}

const parisMonth = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
})

/** "YYYY-MM" of a date in Paris time. */
export const monthOf = (date: Date) => parisMonth.format(date).slice(0, 7)

/** The last `count` months in Paris time, oldest first, the current one last. */
export const lastMonths = (now: Date, count = REPORT_MONTHS) => {
  const [year, month] = monthOf(now).split("-").map(Number)
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - 1 - index), 1))
    return date.toISOString().slice(0, 7)
  })
}

/** A year at the pace of the last days: a rough budget line, blind to the season. */
export const projectYear = (lastDaysCostUsd: number, days = PROJECTION_DAYS) =>
  (lastDaysCostUsd * 365) / days

export const toEur = (usd: number) => usd * USD_TO_EUR

const PROVIDER_LABELS: Record<string, string> = {
  gateway: "Passerelle Terra",
  codex: "Codex (CLI)",
  openrouter: "OpenRouter",
  "claude-cli": "Claude (CLI, dev)",
}

export const providerLabel = (provider: string) => PROVIDER_LABELS[provider] ?? provider

export type UsageSummary = {
  months: (UsageTotals & { month: string })[]
  features: (UsageTotals & { feature: string; label: string })[]
  models: (UsageTotals & { provider: string; model: string; priced: boolean })[]
  total: UsageTotals
  current: UsageTotals
}

/** Months, features and models of the window, biggest spend first. */
export const summarizeUsage = (groups: UsageGroup[], months: string[]): UsageSummary => {
  const inWindow = groups.filter((group) => months.includes(group.month))
  const byMonth = sumBy(inWindow, (group) => group.month)
  const byCost = <T extends UsageTotals>(a: T, b: T) => b.costUsd - a.costUsd || b.calls - a.calls
  return {
    months: months.map((month) => ({ month, ...(byMonth.get(month) ?? EMPTY_TOTALS) })),
    features: [...sumBy(inWindow, (group) => group.feature)]
      .map(([feature, totals]) => ({ feature, label: featureLabel(feature), ...totals }))
      .sort(byCost),
    models: [...sumBy(inWindow, (group) => `${group.provider}\u0000${group.model}`)]
      .map(([key, totals]) => {
        const [provider, model] = key.split("\u0000")
        return { provider, model, priced: priceFor(model) !== null, ...totals }
      })
      .sort(byCost),
    total: inWindow.reduce(add, EMPTY_TOTALS),
    current: byMonth.get(months.at(-1) ?? "") ?? EMPTY_TOTALS,
  }
}

type GroupRow = Omit<UsageGroup, "calls" | "failures" | "estimated"> & {
  calls: number
  failures: number
  estimated: number
}

/** Register lines grouped by Paris month, feature, provider and model. */
export const getUsageGroups = async (since: Date): Promise<UsageGroup[]> => {
  const rows = await prisma.$queryRaw<GroupRow[]>(Prisma.sql`
    SELECT
      to_char(("created_at" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Paris', 'YYYY-MM') AS "month",
      "feature", "provider", "model",
      count(*)::int AS "calls",
      count(*) FILTER (WHERE NOT "success")::int AS "failures",
      count(*) FILTER (WHERE NOT "exact")::int AS "estimated",
      coalesce(sum("input_tokens"), 0)::int AS "inputTokens",
      coalesce(sum("output_tokens"), 0)::int AS "outputTokens",
      coalesce(sum("cached_tokens"), 0)::int AS "cachedTokens",
      coalesce(sum("cost_usd"), 0)::float8 AS "costUsd"
    FROM "ai_usage"
    WHERE "created_at" >= ${since}
    GROUP BY 1, 2, 3, 4
  `)
  return rows.map((row) => ({ ...row, costUsd: Number(row.costUsd) }))
}

/** Start of the report window, a day early: months are cut in Paris time. */
export const reportSince = (now: Date) => {
  const since = new Date(`${lastMonths(now)[0]}-01T00:00:00Z`)
  since.setUTCDate(since.getUTCDate() - 1)
  return since
}

export const getUsageReport = async (now = new Date()) => {
  const months = lastMonths(now)
  const since = reportSince(now)
  const recentSince = new Date(now.getTime() - PROJECTION_DAYS * 24 * 60 * 60 * 1000)
  const [groups, recent] = await Promise.all([
    getUsageGroups(since),
    prisma.aiUsage.aggregate({
      where: { createdAt: { gte: recentSince } },
      _sum: { costUsd: true, inputTokens: true, outputTokens: true },
    }),
  ])
  const recentCostUsd = recent._sum.costUsd ?? 0
  return {
    ...summarizeUsage(groups, months),
    recent: {
      costUsd: recentCostUsd,
      tokens: (recent._sum.inputTokens ?? 0) + (recent._sum.outputTokens ?? 0),
    },
    projectionUsd: projectYear(recentCostUsd),
  }
}

export type UsageExportRow = {
  createdAt: Date
  feature: string
  provider: string
  model: string
  inputTokens: number
  outputTokens: number
  cachedTokens: number
  exact: boolean
  costUsd: number
  durationMs: number
  success: boolean
  errorKind: string | null
  eventId: string | null
  runId: string | null
  userId: string | null
}

/** One line per call, as stored, with the € equivalent next to the dollars. */
export const buildUsageCsv = (rows: UsageExportRow[]) =>
  toCsv([
    [
      "Date (UTC)",
      "Fonction",
      "Code fonction",
      "Fournisseur",
      "Modèle",
      "Tokens entrée",
      "dont en cache",
      "Tokens sortie",
      "Comptage",
      "Équivalent API (USD)",
      "Équivalent API (EUR)",
      "Durée (ms)",
      "Résultat",
      "Erreur",
      "Événement",
      "Lot",
      "Utilisateur",
    ],
    ...rows.map((row) => [
      row.createdAt.toISOString().replace("T", " ").slice(0, 19),
      featureLabel(row.feature),
      row.feature,
      row.provider,
      row.model,
      String(row.inputTokens),
      String(row.cachedTokens),
      String(row.outputTokens),
      row.exact ? "exact" : "estimé",
      csvNumber(row.costUsd),
      csvNumber(toEur(row.costUsd)),
      String(row.durationMs),
      row.success ? "succès" : "échec",
      row.errorKind ?? "",
      row.eventId ?? "",
      row.runId ?? "",
      row.userId ?? "",
    ]),
  ])
