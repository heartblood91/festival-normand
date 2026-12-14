import { test, expect } from "@playwright/test"
import { mockPlaceSearch, positionUnavailable } from "./helpers/place-search"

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

    await expect(page).toHaveURL(/lat=49\.2782&lng=-0\.7023&near=Bayeux/)
    await expect(page.getByRole("button", { name: "Autour de Bayeux" })).toBeVisible()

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
})
