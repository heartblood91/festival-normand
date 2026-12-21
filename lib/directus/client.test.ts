import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fetchDirectusEvents } from "./client"

const page = (from: number, size: number) => ({
  ok: true,
  json: async () => ({ data: Array.from({ length: size }, (_, i) => ({ id: from + i })) }),
})

describe("fetchDirectusEvents", () => {
  const mockFetch = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", mockFetch)
    mockFetch.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("asks for sorted pages, so that no event is missed or read twice", async () => {
    mockFetch.mockResolvedValueOnce(page(0, 200)).mockResolvedValueOnce(page(200, 3))

    const pending = fetchDirectusEvents()
    await vi.runAllTimersAsync()
    const events = await pending

    expect(events).toHaveLength(203)
    const urls = mockFetch.mock.calls.map(([url]) => new URL(url))
    expect(urls.map((url) => url.searchParams.get("offset"))).toEqual(["0", "200"])
    expect(urls.every((url) => url.searchParams.get("sort") === "id")).toBe(true)
  })

  it("gives up on a silent server instead of hanging the page", async () => {
    mockFetch.mockResolvedValueOnce(page(0, 1))
    await fetchDirectusEvents()
    expect(mockFetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
  })

  it("throws when the old site answers with an error", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 503 })
    await expect(fetchDirectusEvents()).rejects.toThrow("503")
  })
})
