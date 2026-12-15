import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  drivingLegs,
  parseOsrmRoute,
  resetRoutingState,
  routingBaseUrl,
  splitPath,
  type LngLat,
} from "@/lib/routing/osrm"

const CAEN = { latitude: 49.1811, longitude: -0.3726 }
const BAYEUX = { latitude: 49.2782, longitude: -0.7023 }

const PATH: LngLat[] = [
  [-0.37, 49.18],
  [-0.5, 49.22],
  [-0.7, 49.28],
  [-0.55, 49.23],
  [-0.37, 49.18],
]

const answer = (overrides: Record<string, unknown> = {}) => ({
  code: "Ok",
  waypoints: [
    { location: [-0.37, 49.18] },
    { location: [-0.7, 49.28] },
    { location: [-0.37, 49.18] },
  ],
  routes: [
    {
      geometry: { type: "LineString", coordinates: PATH },
      legs: [
        { duration: 1680, distance: 30_212 },
        { duration: 1620, distance: 29_688 },
      ],
    },
  ],
  ...overrides,
})

describe("splitPath", () => {
  it("cuts a loop at the stop between, not at its own start", () => {
    const pieces = splitPath(PATH, [PATH[0], [-0.7, 49.28], PATH[0]])
    expect(pieces).toEqual([PATH.slice(0, 3), PATH.slice(2)])
  })

  it("returns nothing without two stops or a path", () => {
    expect(splitPath(PATH, [PATH[0]])).toEqual([])
    expect(splitPath([PATH[0]], [PATH[0], PATH[1]])).toEqual([])
  })
})

describe("parseOsrmRoute", () => {
  it("reads minutes, kilometres and one trace per leg", () => {
    expect(parseOsrmRoute(answer(), 3)).toEqual([
      { minutes: 28, km: 30.2, path: PATH.slice(0, 3) },
      { minutes: 27, km: 29.7, path: PATH.slice(2) },
    ])
  })

  it("never says a drive takes 0 minutes", () => {
    const short = answer({
      waypoints: [{ location: PATH[0] }, { location: PATH[1] }],
      routes: [
        { geometry: { coordinates: PATH.slice(0, 2) }, legs: [{ duration: 12, distance: 90 }] },
      ],
    })
    expect(parseOsrmRoute(short, 2)?.[0]).toMatchObject({ minutes: 1, km: 0.1 })
  })

  it("refuses an error, a wrong number of legs or broken numbers", () => {
    expect(parseOsrmRoute(answer({ code: "NoRoute" }), 3)).toBeNull()
    expect(parseOsrmRoute(answer(), 4)).toBeNull()
    expect(parseOsrmRoute(null, 3)).toBeNull()
    const broken = answer()
    broken.routes[0].legs[1] = { duration: Number.NaN, distance: 1 }
    expect(parseOsrmRoute(broken, 3)).toBeNull()
    expect(
      parseOsrmRoute(answer({ routes: [{ geometry: { coordinates: [["a", 1]] }, legs: [] }] }), 3)
    ).toBeNull()
  })
})

describe("routingBaseUrl", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("is off when unset or not http(s)", () => {
    vi.stubEnv("ROUTING_URL", "")
    expect(routingBaseUrl()).toBeNull()
    vi.stubEnv("ROUTING_URL", "file:///etc/passwd")
    expect(routingBaseUrl()).toBeNull()
    vi.stubEnv("ROUTING_URL", "not a url")
    expect(routingBaseUrl()).toBeNull()
  })

  it("drops trailing slashes", () => {
    vi.stubEnv("ROUTING_URL", "https://routing.example.org/routed-car/")
    expect(routingBaseUrl()).toBe("https://routing.example.org/routed-car")
  })
})

describe("drivingLegs", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    resetRoutingState()
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("ROUTING_URL", "https://routing.example.org/routed-car")
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("asks the server once, then answers the same points from its cache", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(answer())))

    const first = await drivingLegs([CAEN, BAYEUX, CAEN])
    const second = await drivingLegs([CAEN, BAYEUX, CAEN])

    expect(first).toHaveLength(2)
    expect(second).toEqual(first)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(
      "https://routing.example.org/routed-car/route/v1/driving/-0.3726,49.1811;-0.7023,49.2782;-0.3726,49.1811?overview=simplified&geometries=geojson&steps=false"
    )
    expect(init.headers["User-Agent"]).toMatch(/^pierres-en-lumieres-routing\//)
  })

  it("gives up quietly when the server fails, and does not cache the failure", async () => {
    fetchMock.mockResolvedValueOnce(new Response("busy", { status: 429 }))
    expect(await drivingLegs([CAEN, BAYEUX])).toBeNull()
    fetchMock.mockRejectedValueOnce(new Error("offline"))
    resetRoutingState()
    expect(await drivingLegs([CAEN, BAYEUX])).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("does nothing when routing is off or there is no leg", async () => {
    expect(await drivingLegs([CAEN])).toBeNull()
    vi.stubEnv("ROUTING_URL", "")
    expect(await drivingLegs([CAEN, BAYEUX])).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
