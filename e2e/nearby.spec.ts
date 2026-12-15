import { test, expect, type Page } from "@playwright/test"
import { mockPlaceSearch, positionUnavailable } from "./helpers/place-search"

const openPanel = async (page: Page) => {
  const toggle = page.getByRole("button", { name: "Près de moi" })
  // Clicked before hydration, the toggle does nothing: retry until the panel opens.
  await expect(async () => {
    if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click()
    await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 2_000 })
  }).toPass({ timeout: 30_000 })
  return toggle
}

// « Près de moi » must work without GPS: a town or a postcode sorts the programme too.
test.describe("programme: près de moi", () => {
  test("without a position, a town sorts the programme by distance", async ({ page }) => {
    await positionUnavailable(page)
    await mockPlaceSearch(page)
    await page.goto("/fr/evenements")

    const toggle = page.getByRole("button", { name: "Près de moi" })
    // Clicked before hydration, the toggle does nothing: retry until the panel opens.
    await expect(async () => {
      if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click()
      await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 2_000 })
    }).toPass({ timeout: 30_000 })

    await page.getByRole("button", { name: "Utiliser ma position" }).click()
    // Next.js adds its own empty route announcer with the alert role.
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
      "Votre appareil n'a pas pu donner sa position : localisation désactivée, ou ni GPS ni Wi-Fi disponible. Indiquez plutôt votre ville ou votre code postal ci-dessous."
    )
    const town = page.getByLabel("Ville ou code postal")
    await expect(town).toBeFocused()

    await town.fill("Bayeux")
    await page.getByRole("button", { name: "Chercher" }).click()
    await expect(page.getByRole("status").filter({ hasText: "1 lieu trouvé" })).toBeVisible()
    await page
      .getByRole("list", { name: "Lieux trouvés" })
      .getByRole("button", { name: /Bayeux/ })
      .click()

    // Rounded to about 1 km: the shared link does not pinpoint anyone.
    await expect(page).toHaveURL(/lat=49\.28&lng=-0\.70&near=Bayeux/)
    const active = page.getByRole("button", { name: "Autour de Bayeux" })
    await expect(active).toBeVisible()
    await expect(active).toHaveAccessibleDescription("Programme trié par distance")
    await expect(page.getByText(/du plus proche au plus loin de Bayeux/)).toBeVisible()

    await page.getByRole("button", { name: "Ne plus trier par distance" }).click()
    await expect(page).not.toHaveURL(/near=/)
    await expect(page.getByRole("button", { name: "Près de moi" })).toBeVisible()
  })

  test("Escape closes the panel and gives the focus back", async ({ page }) => {
    await page.goto("/fr/evenements")
    const toggle = page.getByRole("button", { name: "Près de moi" })
    await expect(async () => {
      if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click()
      await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 2_000 })
    }).toPass({ timeout: 30_000 })
    await page.getByLabel("Ville ou code postal").focus()
    await page.keyboard.press("Escape")
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await expect(toggle).toBeFocused()
  })

  test("the panel has a visible close button", async ({ page }) => {
    await page.goto("/fr/evenements")
    const toggle = await openPanel(page)
    await page.getByRole("button", { name: "Fermer" }).click()
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await expect(toggle).toBeFocused()
  })

  // Anonymous diagnostics: the admin sees in Statistiques whether locating works.
  test("a failed location is reported without any position", async ({ page }) => {
    await positionUnavailable(page)
    // A beacon's body is not exposed to Playwright: keep a copy of what the page sends.
    await page.addInitScript(() => {
      const beacons: Blob[] = []
      Object.assign(window, { __beacons: beacons })
      const send = navigator.sendBeacon.bind(navigator)
      navigator.sendBeacon = (url, data) => {
        if (data instanceof Blob) beacons.push(data)
        return send(url, data)
      }
    })
    await page.goto("/fr/evenements")
    await openPanel(page)
    const report = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/geo-report") && response.request().method() === "POST"
    )
    await page.getByRole("button", { name: "Utiliser ma position" }).click()

    // Accepted (204). Every test shares one local address, so a full run may reach the
    // rate limit (429): the report itself is checked below either way.
    expect([204, 429]).toContain((await report).status())
    const sent = await page.evaluate(() =>
      Promise.all((window as unknown as { __beacons: Blob[] }).__beacons.map((blob) => blob.text()))
    )
    expect(sent).toHaveLength(1)
    expect(JSON.parse(sent[0])).toMatchObject({
      source: "nearby",
      outcome: "unavailable",
      message: "unavailable",
    })
    expect(sent[0]).not.toMatch(/latitude|longitude|"lat"|"lng"/)
  })

  test.describe("with the device position", () => {
    test.use({
      geolocation: { latitude: 49.182763, longitude: -0.370679 },
      permissions: ["geolocation"],
    })

    test("only rounded coordinates reach the URL", async ({ page }) => {
      await page.goto("/fr/evenements")
      await openPanel(page)
      await page.getByRole("button", { name: "Utiliser ma position" }).click()
      await expect(page).toHaveURL(/lat=49\.18&lng=-0\.37(&|$)/)
      await expect(
        page.getByRole("button", { name: "Près de ma position" })
      ).toHaveAccessibleDescription("Programme trié par distance")
    })
  })

  for (const width of [320, 390]) {
    test.describe(`on a ${width}px phone`, () => {
      test.use({ viewport: { width, height: 800 } })

      test("the location error stays on screen with its close button", async ({ page }) => {
        await positionUnavailable(page)
        await page.goto("/fr/evenements")
        await openPanel(page)
        await page.getByRole("button", { name: "Utiliser ma position" }).click()

        const alert = page.getByRole("alert").filter({ hasText: /\S/ })
        await expect(alert).toBeVisible()
        for (const element of [alert, page.getByRole("button", { name: "Fermer" })]) {
          const box = (await element.boundingBox())!
          expect(box.x).toBeGreaterThanOrEqual(0)
          expect(box.x + box.width).toBeLessThanOrEqual(width)
        }
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
        expect(scrollWidth).toBeLessThanOrEqual(width)
      })

      test("sort and view controls carry visible words", async ({ page }) => {
        await page.goto("/fr/evenements")
        const view = page.getByRole("group", { name: "Affichage" })
        for (const name of ["Liste", "Carte"]) {
          const button = view.getByRole("button", { name })
          await expect(button).toHaveText(name)
          const box = (await button.boundingBox())!
          expect(box.height).toBeGreaterThanOrEqual(44)
        }
        await expect(page.getByRole("button", { name: "Près de moi" })).toHaveText(/Près de moi/)
      })
    })
  }
})
