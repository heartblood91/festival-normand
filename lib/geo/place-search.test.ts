import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanPlaceLabel, parsePlaces, placeSearchUrl, searchPlaces } from "./place-search"

const feature = (properties: Record<string, unknown>, coordinates: unknown = [-0.37, 49.18]) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates },
  properties,
})

describe("placeSearchUrl", () => {
  it("queries the Géoplateforme with a Normandy bias", () => {
    const url = new URL(placeSearchUrl("  Saint-Lô "))
    expect(url.origin + url.pathname).toBe("https://data.geopf.fr/geocodage/search")
    expect(url.searchParams.get("q")).toBe("Saint-Lô")
    expect(url.searchParams.get("limit")).toBe("5")
    expect(url.searchParams.get("lat")).toBe("49.1")
    expect(url.searchParams.get("lon")).toBe("0.0")
  })
})

describe("parsePlaces", () => {
  it("adds postcode and department to a town, the department to an address", () => {
    const places = parsePlaces({
      features: [
        feature({
          label: "Caen",
          postcode: "14000",
          context: "14, Calvados, Normandie",
          type: "municipality",
        }),
        feature(
          {
            label: "12 Rue de la Paix 75002 Paris",
            postcode: "75002",
            context: "75, Paris, Île-de-France",
            type: "housenumber",
          },
          [2.33, 48.87]
        ),
      ],
    })
    expect(places).toEqual([
      { label: "Caen", detail: "14000 · Calvados", latitude: 49.18, longitude: -0.37 },
      { label: "12 Rue de la Paix 75002 Paris", detail: "Paris", latitude: 48.87, longitude: 2.33 },
    ])
  })

  it("drops features without coordinates or label, and odd payloads", () => {
    expect(parsePlaces(null)).toEqual([])
    expect(parsePlaces({ features: "x" })).toEqual([])
    expect(
      parsePlaces({
        features: [
          feature({ label: "Sans coordonnées" }, null),
          feature({ label: "" }),
          feature({ label: "Texte" }, ["a", "b"]),
        ],
      })
    ).toEqual([])
  })
})

describe("searchPlaces", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("does not call the service for a query under 3 characters", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    expect(await searchPlaces("Ca")).toEqual({ ok: true, places: [] })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("reports a failure when the service is down or unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })))
    expect(await searchPlaces("Bayeux")).toEqual({ ok: false })
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")))
    expect(await searchPlaces("Bayeux")).toEqual({ ok: false })
  })

  it("returns the parsed places", async () => {
    const body = JSON.stringify({
      features: [feature({ label: "Bayeux", postcode: "14400", type: "municipality" })],
    })
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status: 200 })))
    const result = await searchPlaces("Bayeux")
    expect(result).toEqual({
      ok: true,
      places: [{ label: "Bayeux", detail: "14400", latitude: 49.18, longitude: -0.37 }],
    })
  })
})

describe("cleanPlaceLabel", () => {
  it("collapses spaces and caps the length", () => {
    expect(cleanPlaceLabel("  Saint-Lô\n ")).toBe("Saint-Lô")
    expect(cleanPlaceLabel(null)).toBe("")
    expect(cleanPlaceLabel("x".repeat(200))).toHaveLength(80)
  })
})
