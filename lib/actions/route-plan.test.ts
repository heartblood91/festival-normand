import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { findMany, drivingLegs, isRateLimited } = vi.hoisted(() => ({
  findMany: vi.fn(),
  drivingLegs: vi.fn(),
  isRateLimited: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: { event: { findMany } } }))
vi.mock("@/lib/queries/visibility", () => ({ publicEventWhere: async () => ({ published: true }) }))
vi.mock("@/lib/rate-limit", () => ({
  createRateLimiter: () => isRateLimited,
  clientKey: async () => "203.0.113.7",
}))
vi.mock("@/lib/routing/osrm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/routing/osrm")>()),
  drivingLegs,
}))

import { planRoutes } from "./route-plan"

const BAYEUX = { id: "bayeux", latitude: 49.2782, longitude: -0.7023 }
const CAEN = { id: "caen", latitude: 49.1811, longitude: -0.3726 }
const LEG = { minutes: 20, km: 25, path: [] }
const HOME = { latitude: 49.123456, longitude: -0.456789 }

describe("planRoutes", () => {
  beforeEach(() => {
    vi.stubEnv("ROUTING_URL", "https://routing.example.org/routed-car")
    findMany
      .mockReset()
      .mockResolvedValue([BAYEUX, CAEN, { id: "nowhere", latitude: 0, longitude: 0 }])
    drivingLegs
      .mockReset()
      .mockImplementation(async (points: unknown[]) => points.slice(1).map(() => LEG))
    isRateLimited.mockReset().mockResolvedValue(false)
  })

  afterEach(() => vi.unstubAllEnvs())

  it("routes published, located stops from the rounded start and back", async () => {
    const result = await planRoutes({
      start: HOME,
      returnToStart: true,
      days: [["caen", "nowhere", "bayeux"], []],
    })

    expect(findMany.mock.calls[0][0].where).toMatchObject({
      published: true,
      id: { in: ["caen", "nowhere", "bayeux"] },
    })
    const home = { latitude: 49.123, longitude: -0.457 }
    expect(drivingLegs).toHaveBeenCalledWith([
      home,
      { latitude: CAEN.latitude, longitude: CAEN.longitude },
      { latitude: BAYEUX.latitude, longitude: BAYEUX.longitude },
      home,
    ])
    expect(result).toEqual({
      status: "ok",
      days: [
        { stops: ["caen", "bayeux"], fromStart: true, toStart: true, legs: [LEG, LEG, LEG] },
        null,
      ],
    })
  })

  it("routes from the first stop without a start point", async () => {
    drivingLegs.mockResolvedValueOnce([LEG])
    const result = await planRoutes({
      start: null,
      returnToStart: true,
      days: [["bayeux", "caen"]],
    })
    expect(drivingLegs).toHaveBeenCalledTimes(1)
    expect(drivingLegs.mock.calls[0][0]).toHaveLength(2)
    expect(result).toMatchObject({ days: [{ fromStart: false, toStart: false }] })
  })

  it("refuses foreign input before reading anything", async () => {
    const invalid = [
      null,
      { start: null, returnToStart: "yes", days: [["caen"]] },
      { start: null, returnToStart: true, days: [] },
      { start: null, returnToStart: true, days: [["caen", "caen"]] },
      { start: null, returnToStart: true, days: [["../etc"]] },
      { start: null, returnToStart: true, days: [Array.from({ length: 11 }, (_, i) => `e${i}`)] },
      { start: { latitude: 40.7, longitude: -74 }, returnToStart: true, days: [["caen"]] },
      { start: { latitude: "49", longitude: 0 }, returnToStart: true, days: [["caen"]] },
    ]
    for (const input of invalid) expect(await planRoutes(input)).toEqual({ status: "invalid" })
    expect(findMany).not.toHaveBeenCalled()
  })

  it("is off without a routing server and limited past the rate", async () => {
    isRateLimited.mockResolvedValueOnce(true)
    expect(await planRoutes({ start: null, returnToStart: true, days: [["caen"]] })).toEqual({
      status: "limited",
    })
    vi.stubEnv("ROUTING_URL", "")
    expect(await planRoutes({ start: null, returnToStart: true, days: [["caen"]] })).toEqual({
      status: "off",
    })
    expect(findMany).not.toHaveBeenCalled()
  })
})
