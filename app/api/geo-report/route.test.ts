import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { upsert, isLimited } = vi.hoisted(() => ({
  upsert: vi.fn(),
  isLimited: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({ prisma: { geolocationReport: { upsert } } }))
vi.mock("@/lib/rate-limit", () => ({
  createRateLimiter: () => isLimited,
  proxiedClientIp: (headers: Headers) => headers.get("x-forwarded-for"),
}))

import { POST } from "./route"

const CHROME_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36"

const request = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest("http://localhost/api/geo-report", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": CHROME_MAC,
      "sec-fetch-site": "same-origin",
      "x-forwarded-for": "203.0.113.7",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })

const failure = {
  source: "nearby",
  outcome: "unavailable",
  permission: "granted",
  durationMs: 15012,
  message: "Network location provider at 'https://www.googleapis.com/' : No response received.",
}

describe("POST /api/geo-report", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined)

  beforeEach(() => {
    vi.clearAllMocks()
    isLimited.mockResolvedValue(false)
    upsert.mockResolvedValue({})
  })

  afterEach(() => vi.useRealTimers())

  it("counts a failure for today with families only, and logs it without the address", async () => {
    vi.useFakeTimers({ now: new Date("2026-05-21T22:30:00Z"), toFake: ["Date"] })

    const response = await POST(request(failure))

    expect(response.status).toBe(204)
    const key = {
      day: new Date("2026-05-22T00:00:00Z"),
      source: "nearby",
      outcome: "unavailable",
      permission: "granted",
      browser: "Chrome",
      os: "macOS",
    }
    expect(upsert).toHaveBeenCalledWith({
      where: { day_source_outcome_permission_browser_os: key },
      create: { ...key, count: 1 },
      update: { count: { increment: 1 } },
    })
    expect(isLimited).toHaveBeenCalledWith("203.0.113.7")
    const logged = JSON.parse(warn.mock.calls[0][0] as string)
    expect(logged).toMatchObject({
      event: "geolocation-failed",
      outcome: "unavailable",
      permission: "granted",
      browser: "Chrome",
      os: "macOS",
      durationMs: 15012,
      message: failure.message,
    })
    expect(JSON.stringify(logged)).not.toContain("203.0.113.7")
    expect(JSON.stringify(logged)).not.toContain("Intel Mac OS X")
  })

  it("counts a success without logging it", async () => {
    const response = await POST(request({ source: "start", outcome: "ok-retry" }))

    expect(response.status).toBe(204)
    expect(upsert.mock.calls[0][0].create).toMatchObject({
      source: "start",
      outcome: "ok-retry",
      permission: "unknown",
    })
    expect(warn).not.toHaveBeenCalled()
  })

  it("never keeps a position or an unknown permission sent by a client", async () => {
    await POST(request({ ...failure, permission: "maybe", latitude: 49.18, longitude: -0.37 }))

    const saved = JSON.stringify(upsert.mock.calls[0][0])
    expect(saved).not.toContain("49.18")
    expect(upsert.mock.calls[0][0].create.permission).toBe("unknown")
    expect(warn.mock.calls[0][0]).not.toContain("49.18")
  })

  it("keeps the browser message on one line", async () => {
    await POST(request({ ...failure, message: "first line\nsecond\u0000line" }))

    expect(JSON.parse(warn.mock.calls[0][0] as string).message).toBe("first line second line")
  })

  it("refuses reports sent from another site", async () => {
    const response = await POST(request(failure, { "sec-fetch-site": "cross-site" }))

    expect(response.status).toBe(403)
    expect(upsert).not.toHaveBeenCalled()
  })

  it("refuses an oversized body, even without Content-Length", async () => {
    const response = await POST(request({ ...failure, padding: "x".repeat(2_000) }))

    expect(response.status).toBe(413)
    expect(upsert).not.toHaveBeenCalled()
  })

  it("refuses malformed reports", async () => {
    for (const body of ["not json", { ...failure, source: "home" }, { source: "nearby" }]) {
      expect((await POST(request(body))).status).toBe(400)
    }
    expect((await POST(request({ ...failure, message: "x".repeat(161) }))).status).toBe(400)
    expect(upsert).not.toHaveBeenCalled()
  })

  it("stops counting a client past the rate limit", async () => {
    isLimited.mockResolvedValue(true)

    const response = await POST(request(failure))

    expect(response.status).toBe(429)
    expect(upsert).not.toHaveBeenCalled()
  })

  it("still answers when the counter cannot be saved", async () => {
    upsert.mockRejectedValue(new Error("database down"))

    const response = await POST(request(failure))

    expect(response.status).toBe(204)
    expect(error).toHaveBeenCalledWith(JSON.stringify({ event: "geolocation-report-not-saved" }))
  })
})
