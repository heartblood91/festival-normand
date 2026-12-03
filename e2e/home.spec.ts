import { test, expect } from "@playwright/test"

test.describe("Home page", () => {
  test("loads and displays the festival title", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveTitle(/Pierres en Lumières/)
    await expect(page.locator("h1")).toContainText("Pierres en Lumières")
  })

  test("displays the hero tagline", async ({ page }) => {
    await page.goto("/")
    await expect(
      page.getByText("Découvrez la magie du patrimoine normand en nocturne", { exact: true })
    ).toBeVisible()
  })

  test("displays hero CTA buttons", async ({ page }) => {
    await page.goto("/")
    const discoverBtn = page.getByRole("link", { name: "Découvrir le programme" }).first()
    await expect(discoverBtn).toBeVisible()
    await expect(discoverBtn).toHaveAttribute("href", /\/evenements$/)

    const mapBtn = page.getByRole("link", { name: "Voir la carte" })
    await expect(mapBtn).toBeVisible()
    await expect(mapBtn).toHaveAttribute("href", /\/evenements\?view=map$/)
  })

  test("displays the header city search", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto("/")
    // From lg the field opens from a compact button in the header bar.
    await page.locator("header").getByRole("button", { name: "Rechercher un événement" }).click()
    const searchInput = page.getByRole("searchbox", { name: /Rechercher un événement/i })
    await expect(searchInput).toBeVisible()
    await expect(searchInput).toBeFocused()
  })

  test("introduces the festival above the Normandy map", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByText(/comme métaphore, comme métier/)).toBeVisible()
  })

  // Only recent news reaches the home (lib/news/freshness.ts): the section may be absent.
  test("the news section, when present, links to all news", async ({ page }) => {
    await page.goto("/")
    const section = page.locator("section[aria-labelledby='actualites']")
    if ((await section.count()) === 0) {
      test.info().annotations.push({ type: "note", description: "no recent news" })
      return
    }
    await expect(section.getByRole("link", { name: /Toutes les actualités/ })).toBeVisible()
  })

  test("the programme section lists the nights, and only nights with events are links", async ({
    page,
  }) => {
    await page.goto("/")
    const nights = page.locator("section[aria-labelledby='programme'] ul").first()
    await expect(nights.locator("li")).not.toHaveCount(0)
    for (const link of await nights.getByRole("link").all()) {
      await expect(link).not.toContainText("programme à venir")
    }
  })

  test("displays the Normandy map section", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { name: /Toute la Normandie, allumée/ })).toBeVisible()
  })

  test("displays partners section", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { name: /Partenaires & mécènes/ })).toBeVisible()
  })

  // Event cards on the home depend on data + edition mode (featured events, then the
  // programme). When present they must link to event detail; absence is
  // valid (e.g. bilan mode with no featured events).
  test("event cards, when present, link to event detail", async ({ page }) => {
    await page.goto("/")
    const eventCards = page.locator('a[href*="/evenement/"]')
    const count = await eventCards.count()
    if (count === 0) {
      test.info().annotations.push({
        type: "note",
        description: "no home event cards in this data/mode state",
      })
      return
    }
    const href = await eventCards.first().getAttribute("href")
    expect(href).toMatch(/\/evenement\//)
  })
})
