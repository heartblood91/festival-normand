import { test, expect, type Page } from "@playwright/test"
import { NO_MAP, showMap, showMapButton } from "./helpers/map"

const EVENT = "/fr/evenement/illumination-abbaye-aux-hommes"

const mapboxRequests = (page: Page) => {
  const urls: string[] = []
  page.on("request", (request) => {
    if (/mapbox\.com/.test(new URL(request.url()).hostname)) urls.push(request.url())
  })
  return urls
}

test.describe("Mapbox waits for the visitor", () => {
  test("nothing reaches Mapbox before the visitor asks for a map, then every map shows", async ({
    page,
  }) => {
    const requests = mapboxRequests(page)
    await page.goto(EVENT)
    const around = page.getByRole("region", { name: "Y aller" })
    test.skip((await showMapButton(around).count()) === 0, NO_MAP)

    await around.scrollIntoViewIfNeeded()
    await expect(showMapButton(around)).toBeVisible()
    await expect(around.getByText(/La carte vient de Mapbox/)).toBeVisible()
    await page.goto("/fr/evenements?view=map")
    await expect(showMapButton(page)).toBeVisible()
    expect(requests).toEqual([])

    await showMap(page)
    await expect(page.locator(".mapboxgl-canvas")).toBeVisible({ timeout: 15_000 })
    expect(requests.length).toBeGreaterThan(0)

    // The choice holds on the next pages.
    await page.goto(EVENT)
    await around.scrollIntoViewIfNeeded()
    await expect(around.getByRole("button", { name: "Zoomer", exact: true })).toBeVisible({
      timeout: 15_000,
    })
    await expect(showMapButton(page)).toHaveCount(0)
  })

  test("the choice expires after six months", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "pierres-en-lumieres-map-consent",
        JSON.stringify({ value: "accepted", expiresAt: "2020-01-01T00:00:00.000Z" })
      )
    })
    await page.goto(EVENT)
    const around = page.getByRole("region", { name: "Y aller" })
    test.skip((await showMapButton(around).count()) === 0, NO_MAP)
    await around.scrollIntoViewIfNeeded()
    // Still asked once hydrated: the expired record is ignored.
    await page.waitForLoadState("networkidle")
    await expect(page.locator(".mapboxgl-canvas")).toHaveCount(0)
    await expect(showMapButton(around)).toBeVisible()
  })
})
