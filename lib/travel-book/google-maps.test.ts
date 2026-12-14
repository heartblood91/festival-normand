import { describe, it, expect } from "vitest"
import { GOOGLE_MAPS_MAX_STOPS, dayRouteLink } from "@/lib/travel-book/google-maps"

const point = (latitude: number, longitude: number) => ({ latitude, longitude })

const paramsOf = (href: string) => new URL(href).searchParams

describe("dayRouteLink", () => {
  it("routes from the start point through the stops to the last one", () => {
    const link = dayRouteLink(
      [point(49.1636, -1.5631), point(49.2311, 0.7236), point(49.2764, -0.7024)],
      point(49.2782, -0.7023)
    )
    expect(link?.stops).toBe(3)
    expect(link?.href).toBe(
      "https://www.google.com/maps/dir/?api=1&origin=49.2782%2C-0.7023" +
        "&destination=49.2764%2C-0.7024&waypoints=49.1636%2C-1.5631%7C49.2311%2C0.7236" +
        "&travelmode=driving"
    )
  })

  it("leaves the origin to Google Maps (the visitor's position) without a start point", () => {
    const params = paramsOf(dayRouteLink([point(49.1811, -0.3726)], null)?.href ?? "")
    expect(params.has("origin")).toBe(false)
    expect(params.has("waypoints")).toBe(false)
    expect(params.get("destination")).toBe("49.1811,-0.3726")
    expect(params.get("travelmode")).toBe("driving")
  })

  it("keeps five decimals at most", () => {
    const params = paramsOf(dayRouteLink([point(49.123456789, -0.1)], null)?.href ?? "")
    expect(params.get("destination")).toBe("49.12346,-0.1")
  })

  it("stops at nine waypoints plus the destination", () => {
    const stops = Array.from({ length: 12 }, (_, index) => point(49 + index / 100, 0))
    const link = dayRouteLink(stops, point(49.5, 0))
    expect(link?.stops).toBe(GOOGLE_MAPS_MAX_STOPS)
    const params = paramsOf(link?.href ?? "")
    expect(params.get("waypoints")?.split("|")).toHaveLength(9)
    expect(params.get("destination")).toBe("49.09,0")
  })

  it("has no link for a day without any position", () => {
    expect(dayRouteLink([], point(49.5, 0))).toBeNull()
  })
})
