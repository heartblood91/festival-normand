import AxeBuilder from "@axe-core/playwright"
import { test, expect, type Page } from "@playwright/test"

// The "Accessibilité" panel: text size, contrast and reading mode, saved on the device and
// applied by an inline script before the first paint (lib/a11y/prepaint.ts).

const rootState = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    return {
      fontSize: getComputedStyle(root).fontSize,
      textSize: root.getAttribute("data-text-size"),
      highContrast: root.classList.contains("high-contrast"),
      reading: root.getAttribute("data-reading"),
    }
  })

const openPanel = async (page: Page) => {
  const button = page
    .locator("[data-header-utility]")
    .getByRole("button", { name: "Accessibilité" })
  await button.click()
  const panel = page.getByRole("dialog", { name: "Accessibilité" })
  await expect(panel).toBeVisible()
  return { button, panel }
}

test.describe("accessibility preferences", () => {
  test.use({ viewport: { width: 1366, height: 900 } })

  test("the panel groups its choices and says what each one does", async ({ page }) => {
    await page.goto("/fr/actualites")
    const { panel } = await openPanel(page)

    for (const legend of ["Taille du texte", "Couleurs", "Lecture"]) {
      await expect(panel.getByRole("group", { name: legend })).toBeVisible()
    }
    const large = panel.getByRole("radio", { name: "150 %" })
    await expect(large).toHaveAccessibleDescription("Très grand")
    await expect(panel.getByRole("radio", { name: "100 %" })).toBeChecked()
    await expect(panel.getByRole("radio", { name: "Couleurs d'origine" })).toBeChecked()
    await expect(panel.getByRole("radio", { name: "Texte original" })).toBeChecked()
    await expect(panel.getByRole("radio", { name: /FALC/ })).toHaveAccessibleDescription(
      /phrases courtes/
    )

    const results = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  test("choices apply at once, survive a reload and can be undone", async ({ page }) => {
    await page.goto("/fr/actualites")
    const { button, panel } = await openPanel(page)

    await panel.getByRole("radio", { name: "150 %" }).check()
    await panel.getByRole("radio", { name: "Contraste élevé" }).check()
    await panel.getByRole("radio", { name: /FALC/ }).check()
    expect(await rootState(page)).toEqual({
      fontSize: "24px",
      textSize: "150",
      highContrast: true,
      reading: "falc",
    })

    await page.keyboard.press("Escape")
    await expect(panel).toBeHidden()
    await expect(button).toBeFocused()

    // Applied by the head script, before React: no flash of the default look.
    await page.reload()
    expect(await rootState(page)).toEqual({
      fontSize: "24px",
      textSize: "150",
      highContrast: true,
      reading: "falc",
    })

    await openPanel(page)
    await page.getByRole("button", { name: "Rétablir l'affichage d'origine" }).click()
    expect(await rootState(page)).toEqual({
      fontSize: "16px",
      textSize: null,
      highContrast: false,
      reading: null,
    })
  })

  test("larger text switches to the layout of a narrower screen", async ({ page }) => {
    await page.goto("/fr/actualites")
    const nav = page.locator('nav[aria-label="Navigation principale"]')
    const menu = page.getByRole("button", { name: /Ouvrir le menu/ })
    await expect(nav).toBeVisible()
    await expect(menu).toBeHidden()

    const { panel } = await openPanel(page)
    await panel.getByRole("radio", { name: "150 %" }).check()
    await page.keyboard.press("Escape")
    // 1366px at 150 % reads like a 910px screen: the menu replaces the full navigation.
    await expect(nav).toBeHidden()
    await expect(menu).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      1366
    )
  })

  test("the device's contrast request is followed until a choice is saved", async ({ page }) => {
    await page.emulateMedia({ contrast: "more" })
    await page.goto("/fr/actualites")
    expect((await rootState(page)).highContrast).toBe(true)

    const { panel } = await openPanel(page)
    await expect(panel.getByText(/Votre appareil demande plus de contraste/)).toBeVisible()
    await panel.getByRole("radio", { name: "Couleurs d'origine" }).check()
    await page.reload()
    expect((await rootState(page)).highContrast).toBe(false)
  })

  test("the former contrast switch is carried over", async ({ page }) => {
    await page.goto("/fr/actualites")
    await page.evaluate(() => localStorage.setItem("pel-high-contrast", "true"))
    await page.reload()
    expect((await rootState(page)).highContrast).toBe(true)

    const { panel } = await openPanel(page)
    await expect(panel.getByRole("radio", { name: "Contraste élevé" })).toBeChecked()
    await panel.getByRole("radio", { name: "125 %" }).check()
    expect(
      await page.evaluate(() => [
        localStorage.getItem("pel-high-contrast"),
        localStorage.getItem("pel:a11y"),
      ])
    ).toEqual([null, JSON.stringify({ textSize: 125, contrast: "high", reading: "default" })])
  })

  test("a page not found keeps the chosen display", async ({ page }) => {
    await page.goto("/fr/actualites")
    await page.evaluate(() =>
      localStorage.setItem("pel:a11y", JSON.stringify({ textSize: 125, contrast: "high" }))
    )
    await page.goto("/fr/page-inexistante")
    await expect.poll(() => rootState(page)).toMatchObject({ textSize: "125", highContrast: true })
  })
})

test.describe("accessibility preferences on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test("the panel opens from the menu and fits the screen at 150 %", async ({ page }) => {
    await page.goto("/fr/actualites")
    await page.getByRole("button", { name: /Ouvrir le menu/ }).click()
    const menu = page.getByRole("dialog")
    await menu.getByRole("button", { name: "Accessibilité" }).click()
    const panel = page.getByRole("dialog", { name: "Accessibilité" })
    await expect(panel).toBeVisible()
    await expect(page.getByRole("dialog")).toHaveCount(1)

    await panel.getByRole("radio", { name: "150 %" }).check()
    await page.getByRole("button", { name: "Fermer" }).last().click()
    await expect(panel).toBeHidden()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })
})
