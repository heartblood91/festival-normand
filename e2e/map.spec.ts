import { test, expect, type Page } from "@playwright/test"

const EVENT = "/fr/evenement/illumination-abbaye-aux-hommes"

const thirdPartyMapRequests = (page: Page) => {
  const urls: string[] = []
  page.on("request", (request) => {
    if (/mapbox\.com$/.test(new URL(request.url()).hostname)) urls.push(request.url())
  })
  return urls
}

test.describe("maps show without a consent step", () => {
  test("the event map loads on its own, from OpenFreeMap, and stores nothing", async ({
    page,
  }) => {
    const mapbox = thirdPartyMapRequests(page)
    await page.goto(EVENT)
    const around = page.getByRole("region", { name: "Y aller" })
    await around.scrollIntoViewIfNeeded()
    await expect(page.getByRole("button", { name: "Afficher la carte" })).toHaveCount(0)
    await expect(around.getByRole("button", { name: "Zoomer", exact: true })).toBeVisible({
      timeout: 15_000,
    })
    const keys = await page.evaluate(() => Object.keys(window.localStorage))
    expect(keys.filter((key) => /mapbox|maplibre/i.test(key))).toEqual([])
    expect(mapbox).toEqual([])
  })

  test("the programme map shows at once", async ({ page }) => {
    await page.goto("/fr/evenements?view=map")
    await expect(page.getByRole("button", { name: "Afficher la carte" })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Zoomer", exact: true })).toBeVisible({
      timeout: 15_000,
    })
  })
})
