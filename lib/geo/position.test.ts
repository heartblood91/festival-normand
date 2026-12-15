import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RETRY_TIMEOUT_MS, requestPositionWithRetry } from "@/lib/geo/position"
import { GEO_REPORT_PATH, reportGeolocation } from "@/lib/geo/report"

type Outcome = { position: GeolocationPosition } | { code: number; message: string }

const position = { coords: { latitude: 49.1829, longitude: -0.3707 } } as GeolocationPosition

const sendBeacon = vi.fn(() => true)
const query = vi.fn(async () => ({ state: "granted" }))

/** The device answers each call with the next outcome. */
const device = (...outcomes: Outcome[]) => {
  const getCurrentPosition = vi.fn(
    (success: PositionCallback, failure: PositionErrorCallback, options: PositionOptions) => {
      void options
      const outcome = outcomes.shift()!
      if ("position" in outcome) success(outcome.position)
      else failure(outcome as GeolocationPositionError)
    }
  )
  vi.stubGlobal("navigator", {
    geolocation: { getCurrentPosition },
    permissions: { query },
    sendBeacon,
  })
  return getCurrentPosition
}

const sentReport = async () => {
  await vi.waitFor(() => expect(sendBeacon).toHaveBeenCalledTimes(1))
  const [path, blob] = sendBeacon.mock.calls[0] as unknown as [string, Blob]
  expect(path).toBe(GEO_REPORT_PATH)
  return JSON.parse(await blob.text())
}

describe("requestPositionWithRetry", () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.unstubAllGlobals())

  it("reports a success without the position", async () => {
    device({ position })

    await expect(requestPositionWithRetry("nearby")).resolves.toBe(position)

    const report = await sentReport()
    expect(report).toMatchObject({ source: "nearby", outcome: "ok", permission: "granted" })
    expect(JSON.stringify(report)).not.toContain("49.18")
  })

  it("retries once with a longer deadline and says so", async () => {
    const getCurrentPosition = device({ code: 3, message: "Timeout expired" }, { position })

    await requestPositionWithRetry("start")

    expect(getCurrentPosition).toHaveBeenCalledTimes(2)
    expect(getCurrentPosition.mock.calls[1][2]).toMatchObject({ timeout: RETRY_TIMEOUT_MS })
    expect(await sentReport()).toMatchObject({ source: "start", outcome: "ok-retry" })
  })

  it("reports the final failure with the browser's own words", async () => {
    device(
      { code: 2, message: "first" },
      { code: 2, message: "Network location provider: No response received." }
    )

    await expect(requestPositionWithRetry("getting-there")).rejects.toMatchObject({ code: 2 })

    expect(await sentReport()).toMatchObject({
      source: "getting-there",
      outcome: "unavailable",
      message: "Network location provider: No response received.",
    })
  })

  it("does not retry a refusal", async () => {
    const getCurrentPosition = device({ code: 1, message: "User denied Geolocation" })

    await expect(requestPositionWithRetry("nearby")).rejects.toMatchObject({ code: 1 })

    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(await sentReport()).toMatchObject({ outcome: "denied" })
  })
})

describe("reportGeolocation", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("says « unknown » when the browser cannot tell the permission", async () => {
    vi.stubGlobal("navigator", { sendBeacon })
    sendBeacon.mockClear()

    await reportGeolocation({ source: "nearby", outcome: "unsupported" })

    expect(await sentReport()).toEqual({
      source: "nearby",
      outcome: "unsupported",
      permission: "unknown",
    })
  })

  it("does nothing without sendBeacon", async () => {
    vi.stubGlobal("navigator", {})

    await expect(
      reportGeolocation({ source: "nearby", outcome: "unsupported" })
    ).resolves.toBeUndefined()
  })
})
