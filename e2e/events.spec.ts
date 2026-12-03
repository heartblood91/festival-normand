import { test, expect } from "@playwright/test"

test.describe("Events list page", () => {
  test("loads and displays the events page title", async ({ page }) => {
    await page.goto("/evenements")
    await expect(page).toHaveTitle(/Programme/)
    await expect(page.getByRole("heading", { name: "Programme", level: 1 })).toBeVisible()
  })

  test("displays event cards in grid", async ({ page }) => {
    await page.goto("/evenements")
    const cards = page.locator('a[href*="/evenement/"]')
    const count = await cards.count()
    expect(count).toBeGreaterThanOrEqual(1)
  })

  test("event cards show titles", async ({ page }) => {
    await page.goto("/evenements")
    const firstCard = page.locator('a[href*="/evenement/"]').first()
    await expect(firstCard.locator("h3")).toBeVisible()
    await expect(firstCard.locator("h3")).not.toHaveText("")
  })

  test("search bar is present and functional", async ({ page }) => {
    await page.goto("/evenements")
    const searchInput = page.getByRole("combobox", {
      name: /Rechercher un événement/i,
    })
    await expect(searchInput).toBeVisible()

    await searchInput.fill("Ca")
    const suggestions = page.locator("#events-city-suggestions")
    await expect(suggestions).toBeVisible()
  })

  test("city suggestions work from the keyboard", async ({ page }) => {
    await page.goto("/evenements")
    const searchInput = page.getByRole("combobox", { name: /Rechercher un événement/i })
    const suggestions = page.locator("#events-city-suggestions")

    await searchInput.fill("Ca")
    await expect(suggestions).toBeVisible()
    await searchInput.press("Escape")
    await expect(suggestions).toBeHidden()
    await expect(searchInput).toBeFocused()

    await searchInput.press("ArrowDown")
    const active = await searchInput.getAttribute("aria-activedescendant")
    expect(active).toBe("events-city-option-0")
    await expect(page.locator(`#${active}`)).toHaveAttribute("aria-selected", "true")
    await searchInput.press("Enter")
    await page.waitForURL(/search=/)
  })

  test("the English programme stays in English after a search", async ({ page }) => {
    await page.goto("/en/evenements")
    const searchInput = page.getByRole("combobox", { name: /Search for an event/i })
    await searchInput.fill("Caen")
    await searchInput.press("Enter")
    await page.waitForURL(/\/en\/evenements\?search=Caen/)
  })

  test("search navigates with URL params", async ({ page }) => {
    await page.goto("/evenements")
    const searchInput = page.getByRole("combobox", {
      name: /Rechercher un événement/i,
    })
    await searchInput.fill("Caen")
    await searchInput.press("Enter")
    await page.waitForURL(/search=Caen/)
    expect(page.url()).toContain("search=Caen")
  })

  test("filter bar applies filters via URL", async ({ page }) => {
    await page.goto("/evenements")
    await page.getByLabel("Catégorie").selectOption("illuminations")
    await page.waitForURL(/category=illuminations/)
    expect(page.url()).toContain("category=illuminations")
  })

  test("several nights can be selected together", async ({ page }) => {
    await page.goto("/evenements")
    // Night chips come from the current edition; pick the first and the last.
    // "Ven 21, vendredi 21 mai" (long date for screen readers): theme chips carry a count instead.
    const nightChips = page.locator("button[aria-pressed]").filter({ hasText: /^\S+ \d{1,2},/ })
    const count = await nightChips.count()
    expect(count).toBeGreaterThanOrEqual(2)
    const shortDate = async (chip: typeof nightChips) => (await chip.textContent())!.split(",")[0]
    const first = await shortDate(nightChips.first())
    const last = await shortDate(nightChips.last())

    await nightChips.first().click()
    await page.waitForURL(/date=\d{2}$/)
    await page.locator("button[aria-pressed]").filter({ hasText: last }).click()
    await page.waitForURL(/date=\d{2}(%2C|,)\d{2}/)

    await expect(page.locator("button[aria-pressed]").filter({ hasText: first })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    await expect(page.locator("button[aria-pressed]").filter({ hasText: last })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
  })

  test("active filters can be cleared at once, keeping the search", async ({ page }) => {
    await page.goto("/evenements?category=illuminations&search=Caen")
    await expect(page.getByLabel("Catégorie")).toHaveValue("illuminations")

    await page.getByRole("button", { name: "Tout effacer" }).click()
    await page.waitForURL((url) => !url.search.includes("category"))
    expect(page.url()).toContain("search=Caen")
  })

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test("filters fold behind one button", async ({ page }) => {
      await page.goto("/evenements")
      const toggle = page.getByRole("button", { name: /^Filtres/ })
      await expect(toggle).toHaveAttribute("aria-expanded", "false")
      await expect(page.getByLabel("Catégorie")).toBeHidden()

      await toggle.click()
      await expect(toggle).toHaveAttribute("aria-expanded", "true")
      await page.getByLabel("Catégorie").selectOption("illuminations")
      await page.waitForURL(/category=illuminations/)
      await expect(page.getByRole("button", { name: "Filtres (1)" })).toBeVisible()
    })
  })

  test("empty state shown when no results", async ({ page }) => {
    await page.goto("/evenements?search=xyznonexistent123")
    await expect(page.getByText("Aucun événement trouvé")).toBeVisible()
  })

  test("event card links navigate to event detail", async ({ page }) => {
    await page.goto("/evenements")
    const firstCard = page.locator('a[href*="/evenement/"]').first()
    const href = await firstCard.getAttribute("href")
    expect(href).toMatch(/\/evenement\//)
  })

  test("navigates from homepage to events page", async ({ page }) => {
    await page.goto("/")
    const link = page.getByRole("link", { name: "Découvrir le programme" }).first()
    await link.click()
    await page.waitForURL(/\/evenements$/)
    await expect(page.getByRole("heading", { name: "Programme", level: 1 })).toBeVisible()
  })
})
