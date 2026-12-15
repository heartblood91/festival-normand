import { beforeEach, describe, expect, it, vi } from "vitest"

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { geolocationReport: { findMany } } }))

import { browserFamily, getGeoReportStats, osFamily } from "@/lib/geo/geo-reports"

const AGENTS = {
  chromeMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  chromeIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1",
  firefoxLinux: "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0",
  samsungAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36",
}

describe("browser and system families", () => {
  it.each([
    ["chromeMac", "Chrome", "macOS"],
    ["safariIphone", "Safari", "iOS"],
    ["chromeIphone", "Chrome", "iOS"],
    ["firefoxLinux", "Firefox", "Linux"],
    ["edgeWindows", "Edge", "Windows"],
    ["samsungAndroid", "Samsung Internet", "Android"],
    ["chromeAndroid", "Chrome", "Android"],
  ] as const)("reads %s as %s on %s", (agent, browser, os) => {
    expect(browserFamily(AGENTS[agent])).toBe(browser)
    expect(osFamily(AGENTS[agent])).toBe(os)
  })

  it("files anything else under « Autre »", () => {
    expect(browserFamily("curl/8.5.0")).toBe("Autre")
    expect(osFamily("")).toBe("Autre")
  })
})

describe("getGeoReportStats", () => {
  beforeEach(() => vi.clearAllMocks())

  it("reads the last 30 Paris days and adds up outcomes and devices", async () => {
    findMany.mockResolvedValue([
      { outcome: "ok", permission: "granted", browser: "Safari", os: "iOS", count: 5 },
      { outcome: "ok-retry", permission: "granted", browser: "Chrome", os: "macOS", count: 1 },
      { outcome: "unavailable", permission: "granted", browser: "Chrome", os: "macOS", count: 3 },
      { outcome: "unavailable", permission: "unknown", browser: "Firefox", os: "Linux", count: 1 },
      { outcome: "denied", permission: "denied", browser: "Safari", os: "iOS", count: 2 },
    ])

    const stats = await getGeoReportStats(30, new Date("2026-12-15T10:00:00Z"))

    expect(findMany.mock.calls[0][0].where).toEqual({
      day: { gte: new Date("2026-11-16T00:00:00Z") },
    })
    expect(stats).toMatchObject({
      attempts: 12,
      succeeded: 6,
      denied: 2,
      unavailableWhileGranted: 3,
    })
    expect(stats.byOutcome).toEqual([
      { outcome: "ok", count: 5 },
      { outcome: "unavailable", count: 4 },
      { outcome: "denied", count: 2 },
      { outcome: "ok-retry", count: 1 },
    ])
    expect(stats.byDevice).toEqual([
      { browser: "Safari", os: "iOS", attempts: 7, succeeded: 5 },
      { browser: "Chrome", os: "macOS", attempts: 4, succeeded: 1 },
      { browser: "Firefox", os: "Linux", attempts: 1, succeeded: 0 },
    ])
  })
})
