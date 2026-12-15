import type { Page } from "@playwright/test"

export const BAYEUX = { latitude: 49.2782, longitude: -0.7023 }

// The national address search is called from the browser: answer it locally so the
// tests neither depend on it nor send it anything.
export const mockPlaceSearch = (page: Page) =>
  page.route("https://data.geopf.fr/geocodage/search**", (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: [BAYEUX.longitude, BAYEUX.latitude] },
            properties: {
              label: "Bayeux",
              postcode: "14400",
              context: "14, Calvados, Normandie",
              type: "municipality",
              score: 0.95,
            },
          },
        ],
      },
    })
  )

/** Stubs the browser position: the device cannot locate itself (no GPS, no Wi-Fi). */
export const positionUnavailable = (page: Page) =>
  page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) =>
      error?.({ code: 2, message: "unavailable" } as GeolocationPositionError)
  })
