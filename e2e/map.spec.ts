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
  test("the event map loads on its own, from OpenFreeMap, and stores nothing", async ({ page }) => {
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

test.describe("programme map", () => {
  test("says it is loading, with a way back to the list, until it can be used", async ({
    page,
    request,
  }) => {
    const html = await (await request.get("/fr/evenements?view=map&page=1")).text()
    expect(html).toMatch(/role="status"[^>]*>Chargement de la carte…</)
    expect(html).toMatch(/href="\/fr\/evenements\?page=1"/)

    await page.goto("/fr/evenements?view=map")
    await expect(page.getByRole("button", { name: /visibles? sur la carte/ })).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByText("Chargement de la carte…")).toHaveCount(0)
  })

  test("lists the events in view for the keyboard, shows one, then gives the focus back", async ({
    page,
  }) => {
    await page.goto("/fr/evenements?view=map")
    const toggle = page.getByRole("button", { name: /visibles? sur la carte/ })
    await expect(toggle).toBeVisible({ timeout: 15_000 })
    const total = Number((await toggle.textContent())?.match(/\d+/)?.[0])
    test.skip(!total, "no event on the map")

    // The count is announced, and the list stays folded until asked for.
    await expect(page.getByRole("status").filter({ hasText: /visibles? sur la carte/ })).toHaveText(
      (await toggle.textContent()) ?? ""
    )
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await toggle.click()
    await expect(toggle).toHaveAttribute("aria-expanded", "true")

    const show = page.getByRole("button", { name: /^Voir sur la carte : / })
    await expect(show).toHaveCount(total)
    const item = page.getByRole("listitem").filter({ has: show }).first()
    await expect(item.getByRole("link")).toHaveAttribute("href", /\/fr\/evenement\//)

    const opener = show.first()
    await opener.focus()
    await page.keyboard.press("Enter")
    const popup = page.locator(".maplibregl-popup")
    await expect(popup).toHaveCount(1)
    await expect(popup.getByRole("link", { name: "Voir l'événement" })).toBeFocused()

    await page.keyboard.press("Escape")
    await expect(popup).toHaveCount(0)
    await expect(opener).toBeFocused()

    // Centred on one event, the map can frame them all again.
    const showAll = page.getByRole("button", { name: /^Revoir (l'événement|les \d+ événements)/ })
    await showAll.click()
    await expect(toggle).toHaveText(new RegExp(`^${total} événements? visibles? sur la carte`))
    await expect(showAll).toBeFocused()
  })
})
