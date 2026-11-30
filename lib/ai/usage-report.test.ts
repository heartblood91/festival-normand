import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import {
  buildUsageCsv,
  EMPTY_TOTALS,
  lastMonths,
  monthOf,
  projectYear,
  reportSince,
  summarizeUsage,
  type UsageGroup,
} from "./usage-report"

const group = (overrides: Partial<UsageGroup>): UsageGroup => ({
  ...EMPTY_TOTALS,
  month: "2026-11",
  feature: "translation",
  provider: "gateway",
  model: "gpt-6.1-terra",
  calls: 1,
  inputTokens: 1000,
  outputTokens: 100,
  costUsd: 0.0015,
  ...overrides,
})

describe("months", () => {
  it("cuts months in Paris time", () => {
    // 23:30 UTC on 31 October is already November in Paris.
    expect(monthOf(new Date("2026-10-31T23:30:00Z"))).toBe("2026-11")
    expect(monthOf(new Date("2026-10-31T22:30:00Z"))).toBe("2026-10")
  })

  it("lists the last twelve months, oldest first, across the year", () => {
    const months = lastMonths(new Date("2026-02-10T12:00:00Z"))
    expect(months).toHaveLength(12)
    expect(months[0]).toBe("2025-03")
    expect(months.at(-1)).toBe("2026-02")
  })

  it("starts the window a day before the first month", () => {
    expect(reportSince(new Date("2026-11-30T12:00:00Z")).toISOString()).toBe(
      "2025-11-30T00:00:00.000Z"
    )
  })
})

describe("summarizeUsage", () => {
  const months = lastMonths(new Date("2026-11-30T12:00:00Z"))

  it("adds up months, features and models, biggest spend first", () => {
    const summary = summarizeUsage(
      [
        group({}),
        group({ feature: "alt-text", costUsd: 0.01, estimated: 1 }),
        group({ month: "2026-10", feature: "alt-text", costUsd: 0.02, failures: 1 }),
        group({ provider: "codex", model: "gpt-5-codex", costUsd: 0 }),
        // Outside the window: ignored.
        group({ month: "2025-10", costUsd: 5 }),
      ],
      months
    )
    expect(summary.months).toHaveLength(12)
    expect(summary.months.at(-1)).toMatchObject({ month: "2026-11", calls: 3 })
    expect(summary.months.at(-2)).toMatchObject({ month: "2026-10", calls: 1, failures: 1 })
    expect(summary.months[0]).toMatchObject({ month: "2025-12", calls: 0, costUsd: 0 })
    expect(summary.features.map((feature) => [feature.label, feature.calls])).toEqual([
      ["Textes alternatifs", 2],
      ["Traduction FR → EN", 2],
    ])
    expect(summary.features[0].estimated).toBe(1)
    expect(summary.models).toEqual([
      expect.objectContaining({
        provider: "gateway",
        model: "gpt-6.1-terra",
        calls: 3,
        priced: true,
      }),
      expect.objectContaining({ provider: "codex", model: "gpt-5-codex", calls: 1, priced: false }),
    ])
    expect(summary.total.calls).toBe(4)
    expect(summary.total.costUsd).toBeCloseTo(0.0315)
    expect(summary.current.calls).toBe(3)
  })

  it("returns empty totals without any call", () => {
    const summary = summarizeUsage([], months)
    expect(summary.total).toEqual(EMPTY_TOTALS)
    expect(summary.current).toEqual(EMPTY_TOTALS)
    expect(summary.features).toEqual([])
  })
})

describe("projectYear", () => {
  it("extends the pace of the last 30 days to a year", () => {
    expect(projectYear(3)).toBeCloseTo(36.5)
    expect(projectYear(0)).toBe(0)
  })
})

describe("buildUsageCsv", () => {
  it("writes one line per call with French decimals and no formula", () => {
    const csv = buildUsageCsv([
      {
        createdAt: new Date("2026-11-30T14:05:09Z"),
        feature: "alt-text",
        provider: "claude-cli",
        model: "claude-haiku-5-5",
        inputTokens: 1200,
        outputTokens: 80,
        cachedTokens: 200,
        exact: true,
        costUsd: 0.00014,
        durationMs: 3200,
        success: false,
        errorKind: "-unavailable",
        eventId: "e1",
        runId: null,
        userId: null,
      },
    ])
    expect(csv.startsWith("﻿Date (UTC);Fonction;")).toBe(true)
    const line = csv.split("\r\n")[1].split(";")
    expect(line.slice(0, 12)).toEqual([
      "2026-11-30 14:05:09",
      "Textes alternatifs",
      "alt-text",
      "claude-cli",
      "claude-haiku-5-5",
      "1200",
      "200",
      "80",
      "exact",
      "0,00014",
      "0,00012",
      "3200",
    ])
    expect(line[12]).toBe("échec")
    expect(line[13]).toBe("'-unavailable")
    expect(line[14]).toBe("e1")
  })
})
