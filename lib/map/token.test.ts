import { afterEach, describe, expect, it, vi } from "vitest"
import { hasMapboxToken, mapboxToken } from "@/lib/map/token"

describe("Mapbox token", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("reports a missing token, so maps are left out", () => {
    vi.stubEnv("NEXT_PUBLIC_MAPBOX_TOKEN", "")
    expect(hasMapboxToken()).toBe(false)
    expect(mapboxToken()).toBe("")
  })

  it("passes the token through", () => {
    vi.stubEnv("NEXT_PUBLIC_MAPBOX_TOKEN", "pk.test")
    expect(hasMapboxToken()).toBe(true)
    expect(mapboxToken()).toBe("pk.test")
  })
})
