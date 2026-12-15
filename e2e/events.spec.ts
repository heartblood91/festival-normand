import { test, expect } from "@playwright/test"
import { EVENT_LINK } from "./helpers/event-links"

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
    const firstCard = page.locator(EVENT_LINK).first()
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
    const nightChips = page.getByRole("group", { name: "Soirs du festival" }).getByRole("button")
    const count = await nightChips.count()
    expect(count).toBeGreaterThanOrEqual(2)
    const first = nightChips.first()
    const last = nightChips.last()

    await first.click()
    await page.waitForURL(/date=\d{2}$/)
    await last.click()
    await page.waitForURL(/date=\d{2}(%2C|,)\d{2}/)

    await expect(first).toHaveAttribute("aria-pressed", "true")
    await expect(last).toHaveAttribute("aria-pressed", "true")
  })

  test("a night chip is named by the date it shows", async ({ page }) => {
    for (const [path, group, date] of [
      ["/evenements", "Soirs du festival", /^\S+ \d{1,2} \S+/],
      ["/en/evenements", "Festival nights", /^\S+ \S+ \d{1,2}/],
    ] as const) {
      await page.goto(path)
      const chips = page.getByRole("group", { name: group }).getByRole("button")
      for (const chip of await chips.all()) {
        const text = (await chip.innerText()).trim()
        expect(text).toMatch(date)
        // The visible words come first in the name, said only once (WCAG 2.5.3).
        await expect(chip).toHaveAccessibleName(text)
      }
    }
  })

  test("a night without any published event says its programme is coming", async ({ page }) => {
    await page.goto("/evenements")
    const upcoming = page
      .getByRole("group", { name: "Soirs du festival" })
      .getByRole("button", { name: /à venir$/ })
    test.skip((await upcoming.count()) === 0, "every night already has published events")

    await upcoming.first().click()
    await page.waitForURL(/date=/)
    await expect(page.getByText(/^Programme à venir : /)).toBeVisible()
    await expect(page.getByText("Aucun événement trouvé")).toBeHidden()
  })

  test("the controls follow Back and Forward", async ({ page }) => {
    await page.goto("/evenements")
    const category = page.getByLabel("Catégorie")
    const night = page.getByRole("group", { name: "Soirs du festival" }).getByRole("button").first()

    await category.selectOption("illuminations")
    await page.waitForURL(/category=illuminations/)
    await night.click()
    await page.waitForURL(/date=/)
    await expect(night).toHaveAttribute("aria-pressed", "true")

    await page.goBack()
    await page.waitForURL((url) => !url.search.includes("date="))
    await expect(night).toHaveAttribute("aria-pressed", "false")
    await expect(category).toHaveValue("illuminations")

    await page.goBack()
    await page.waitForURL((url) => !url.search.includes("category"))
    await expect(category).toHaveValue("")
    await expect(page.getByRole("button", { name: /^Effacer les filtres/ })).toBeHidden()

    await page.goForward()
    await page.waitForURL(/category=illuminations/)
    await expect(category).toHaveValue("illuminations")
    await expect(page.getByRole("button", { name: "Effacer les filtres" })).toBeVisible()
  })

  test("the search field follows Back and Forward", async ({ page }) => {
    await page.goto("/evenements")
    const searchInput = page.getByRole("combobox", { name: /Rechercher un événement/i })
    await searchInput.fill("Caen")
    await searchInput.press("Enter")
    await page.waitForURL(/search=Caen/)

    await page.goBack()
    await page.waitForURL((url) => !url.search.includes("search"))
    await expect(searchInput).toHaveValue("")
    await page.goForward()
    await page.waitForURL(/search=Caen/)
    await expect(searchInput).toHaveValue("Caen")
  })

  test("clearing removes the filters and the search, not the edition", async ({ page }) => {
    await page.goto("/evenements?edition=current&category=illuminations&search=Caen")
    await expect(page.getByLabel("Catégorie")).toHaveValue("illuminations")

    await page.getByRole("button", { name: "Effacer la recherche et les filtres" }).click()
    await page.waitForURL((url) => !url.search.includes("category"))
    expect(page.url()).not.toContain("search=")
    expect(page.url()).toContain("edition=current")
    await expect(page.getByLabel("Catégorie")).toHaveValue("")
    await expect(page.getByRole("combobox", { name: /Rechercher un événement/i })).toHaveValue("")
  })

  test("the search has its own clear button", async ({ page }) => {
    await page.goto("/evenements?search=Caen")
    const searchInput = page.getByRole("combobox", { name: /Rechercher un événement/i })
    await expect(searchInput).toHaveValue("Caen")

    await page.getByRole("button", { name: "Effacer la recherche" }).click()
    await page.waitForURL((url) => !url.search.includes("search"))
    await expect(searchInput).toHaveValue("")
    await expect(searchInput).toBeFocused()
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
    const firstCard = page.locator(EVENT_LINK).first()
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
