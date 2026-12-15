import { describe, it, expect } from "vitest"
import { MAX_LINK_STOPS, dayRouteLink, legLink } from "@/lib/travel-book/nav-links"

const point = (latitude: number, longitude: number) => ({ latitude, longitude })

const paramsOf = (href: string) => new URL(href).searchParams

const CAEN = point(49.1829, -0.3707)
const STOPS = [point(49.1636, -1.5631), point(49.2311, 0.7236), point(49.2764, -0.7024)]

describe("dayRouteLink in Google Maps", () => {
  it("routes from the start point through the stops to the last one", () => {
    const link = dayRouteLink("google", STOPS, point(49.2782, -0.7023))
    expect(link?.stops).toBe(3)
    expect(link?.href).toBe(
      "https://www.google.com/maps/dir/?api=1&origin=49.2782%2C-0.7023" +
        "&destination=49.2764%2C-0.7024&waypoints=49.1636%2C-1.5631%7C49.2311%2C0.7236" +
        "&travelmode=driving"
    )
  })

  it("comes back to the start point when the day ends there", () => {
    const params = paramsOf(dayRouteLink("google", STOPS, CAEN, true)?.href ?? "")
    expect(params.get("origin")).toBe("49.1829,-0.3707")
    expect(params.get("destination")).toBe("49.1829,-0.3707")
    expect(params.get("waypoints")?.split("|")).toHaveLength(3)
  })

  it("leaves the origin to Google Maps (the visitor's position) without a start point", () => {
    const params = paramsOf(
      dayRouteLink("google", [point(49.1811, -0.3726)], null, true)?.href ?? ""
    )
    expect(params.has("origin")).toBe(false)
    expect(params.has("waypoints")).toBe(false)
    expect(params.get("destination")).toBe("49.1811,-0.3726")
    expect(params.get("travelmode")).toBe("driving")
  })

  it("keeps five decimals at most", () => {
    const params = paramsOf(dayRouteLink("google", [point(49.123456789, -0.1)], null)?.href ?? "")
    expect(params.get("destination")).toBe("49.12346,-0.1")
  })

  it("stops at nine waypoints plus the destination", () => {
    const stops = Array.from({ length: 12 }, (_, index) => point(49 + index / 100, 0))
    const link = dayRouteLink("google", stops, point(49.5, 0))
    expect(link?.stops).toBe(MAX_LINK_STOPS)
    const params = paramsOf(link?.href ?? "")
    expect(params.get("waypoints")?.split("|")).toHaveLength(9)
    expect(params.get("destination")).toBe("49.09,0")
  })

  it("keeps nine stops when the destination is the way back", () => {
    const stops = Array.from({ length: 12 }, (_, index) => point(49 + index / 100, 0))
    expect(dayRouteLink("google", stops, CAEN, true)?.stops).toBe(9)
  })

  it("has no link for a day without any position", () => {
    expect(dayRouteLink("google", [], point(49.5, 0))).toBeNull()
  })
})

describe("dayRouteLink in Apple Plans", () => {
  it("uses the unified directions URL with one waypoint parameter per stop", () => {
    const link = dayRouteLink("apple", STOPS, CAEN, true)
    const url = new URL(link?.href ?? "")
    expect(url.origin + url.pathname).toBe("https://maps.apple.com/directions")
    expect(url.searchParams.get("source")).toBe("49.1829,-0.3707")
    expect(url.searchParams.get("destination")).toBe("49.1829,-0.3707")
    expect(url.searchParams.getAll("waypoint")).toEqual([
      "49.1636,-1.5631",
      "49.2311,0.7236",
      "49.2764,-0.7024",
    ])
    expect(url.searchParams.get("mode")).toBe("driving")
  })

  it("starts from the visitor's position without a start point", () => {
    const params = paramsOf(dayRouteLink("apple", STOPS, null)?.href ?? "")
    expect(params.has("source")).toBe(false)
    expect(params.get("destination")).toBe("49.2764,-0.7024")
    expect(params.getAll("waypoint")).toHaveLength(2)
  })
})

describe("Waze", () => {
  it("has no day link: it guides to one place at a time", () => {
    expect(dayRouteLink("waze", STOPS, CAEN, true)).toBeNull()
  })
})

describe("legLink", () => {
  const BAYEUX = point(49.2764, -0.7024)

  it("navigates to one place with Waze", () => {
    expect(legLink("waze", BAYEUX)).toBe("https://waze.com/ul?ll=49.2764%2C-0.7024&navigate=yes")
  })

  it("leaves the origin to Google Maps, so the guidance starts where the visitor is", () => {
    expect(legLink("google", BAYEUX)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=49.2764%2C-0.7024&travelmode=driving"
    )
  })

  it("uses the address form every version of Apple Plans reads", () => {
    expect(legLink("apple", BAYEUX)).toBe(
      "https://maps.apple.com/?daddr=49.2764%2C-0.7024&dirflg=d"
    )
  })
})
