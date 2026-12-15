import { prisma } from "@/lib/prisma"
import { parisToday } from "@/lib/admin/event-list"
import type { GeoOutcome, GeoPermission, GeoSource } from "@/lib/geo/report"

const DAY_MS = 24 * 60 * 60_000
export const GEO_REPORT_DAYS = 30
export const OTHER_FAMILY = "Autre"

// Order matters: Edge and Opera also say "Chrome", Chrome also says "Safari".
const BROWSERS: readonly [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\/|Chromium\//, "Chrome"],
  [/Safari\//, "Safari"],
]

// iOS says "like Mac OS X" and Android says "Linux": test them first.
const SYSTEMS: readonly [RegExp, string][] = [
  [/iPhone|iPad|iPod/, "iOS"],
  [/Android/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Windows/, "Windows"],
  [/Macintosh|Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
]

const family = (patterns: readonly [RegExp, string][], userAgent: string) =>
  patterns.find(([pattern]) => pattern.test(userAgent))?.[1] ?? OTHER_FAMILY

/** Browser family only: the user agent itself is never stored. */
export const browserFamily = (userAgent: string) => family(BROWSERS, userAgent)

/** System family only (an iPad in desktop mode reads as macOS). */
export const osFamily = (userAgent: string) => family(SYSTEMS, userAgent)

export type GeoReportKey = {
  source: GeoSource
  outcome: GeoOutcome
  permission: GeoPermission
  browser: string
  os: string
}

/** One more attempt in today's (Paris) counter for this combination. */
export const recordGeoReport = (key: GeoReportKey, now = new Date()) => {
  const where = { ...key, day: parisToday(now) }
  return prisma.geolocationReport.upsert({
    where: { day_source_outcome_permission_browser_os: where },
    create: { ...where, count: 1 },
    update: { count: { increment: 1 } },
  })
}

const SUCCESS: readonly string[] = ["ok", "ok-retry"]

type Tally = { attempts: number; succeeded: number }

export type GeoReportStats = {
  attempts: number
  succeeded: number
  denied: number
  /** Allowed by the visitor, yet the device could not tell where it is. */
  unavailableWhileGranted: number
  byOutcome: { outcome: string; count: number }[]
  byDevice: ({ browser: string; os: string } & Tally)[]
}

const sortByCount = <T>(entries: [string, T][], count: (value: T) => number) =>
  entries.sort(([, a], [, b]) => count(b) - count(a))

/** Last `days` Paris days, today included. */
export const getGeoReportStats = async (
  days = GEO_REPORT_DAYS,
  now = new Date()
): Promise<GeoReportStats> => {
  const since = new Date(parisToday(now).getTime() - (days - 1) * DAY_MS)
  const rows = await prisma.geolocationReport.findMany({
    where: { day: { gte: since } },
    select: { outcome: true, permission: true, browser: true, os: true, count: true },
  })

  const byOutcome = new Map<string, number>()
  const byDevice = new Map<string, { browser: string; os: string } & Tally>()
  const stats = { attempts: 0, succeeded: 0, denied: 0, unavailableWhileGranted: 0 }
  for (const row of rows) {
    const success = SUCCESS.includes(row.outcome)
    stats.attempts += row.count
    if (success) stats.succeeded += row.count
    if (row.outcome === "denied") stats.denied += row.count
    if (row.outcome === "unavailable" && row.permission === "granted") {
      stats.unavailableWhileGranted += row.count
    }
    byOutcome.set(row.outcome, (byOutcome.get(row.outcome) ?? 0) + row.count)
    const deviceKey = `${row.browser}\u0000${row.os}`
    const device = byDevice.get(deviceKey) ?? {
      browser: row.browser,
      os: row.os,
      attempts: 0,
      succeeded: 0,
    }
    device.attempts += row.count
    if (success) device.succeeded += row.count
    byDevice.set(deviceKey, device)
  }

  return {
    ...stats,
    byOutcome: sortByCount([...byOutcome], (count) => count).map(([outcome, count]) => ({
      outcome,
      count,
    })),
    byDevice: sortByCount([...byDevice], (device) => device.attempts).map(([, device]) => device),
  }
}
