import { test, expect } from "@playwright/test"

test.describe("Festival page", () => {
  test("has correct title", async ({ page }) => {
    await page.goto("/festival")

    await expect(page).toHaveTitle(/Pierres en Lumières.*festival unique|Le Festival/)
  })

  // Page copy is edited in the admin, so assert structure rather than wording.
  test("displays festival introduction", async ({ page }) => {
    await page.goto("/festival")

    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
    await expect(page.locator("article p").filter({ hasText: /2009/ }).first()).toBeVisible()
  })

  test("renders all five department sections", async ({ page }) => {
    await page.goto("/festival")

    await expect(page.getByRole("heading", { name: /Calvados/ })).toBeVisible()
    await expect(page.getByRole("heading", { name: /Eure/ })).toBeVisible()
    await expect(page.getByRole("heading", { name: /Manche/ })).toBeVisible()
    await expect(page.getByRole("heading", { name: /Orne/ })).toBeVisible()
    await expect(page.getByRole("heading", { name: /Seine-Maritime/ })).toBeVisible()
  })

  test("each department has a contact email", async ({ page }) => {
    await page.goto("/festival")

    await expect(page.getByText("pierresenlumieres@calvados.fr")).toBeVisible()
    await expect(page.getByText("patrimoines@eure.fr")).toBeVisible()
    await expect(page.getByText("patrimoine@manche.fr")).toBeVisible()
    await expect(page.getByText("jamet.juliette@orne.fr")).toBeVisible()
    await expect(page.getByText("patrimoine@seinemaritime.fr")).toBeVisible()
  })

  test("does not repeat the page title as a content heading", async ({ page }) => {
    await page.goto("/festival")

    const title = (await page.getByRole("heading", { level: 1 }).textContent())?.trim() ?? ""
    await expect(
      page
        .locator("article h2")
        .filter({ hasText: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) })
    ).toHaveCount(0)
  })

  test("displays Fondation du Patrimoine section", async ({ page }) => {
    await page.goto("/festival")

    await expect(page.getByRole("heading", { name: /Fondation du Patrimoine/ })).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Fondation du Patrimoine", exact: true })
    ).toBeVisible()
  })

  test("lists its sections in « Sur cette page » and jumps below the header", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/festival")

    const toc = page.getByRole("navigation", { name: "Sur cette page" })
    await expect(toc.getByRole("link")).toHaveCount(6)
    await expect(toc.getByRole("link").first()).toHaveText("Le Calvados")

    // The text and its side column share the header width.
    const article = (await page.locator("article h2").first().boundingBox())!
    const aside = (await toc.boundingBox())!
    expect(aside.x).toBeGreaterThan(article.x + article.width / 2)

    await toc.getByRole("link", { name: "L'Orne" }).click()
    await expect(page).toHaveURL(/#l-orne$/)
    const heading = page.getByRole("heading", { level: 2, name: "L'Orne" })
    await expect(heading).toBeInViewport()
    // The sticky header settles while scrolling: compare once it is still.
    await expect
      .poll(() =>
        heading.evaluate((element) => {
          const header = document.querySelector("[data-site-header]")!
          return element.getBoundingClientRect().top - header.getBoundingClientRect().bottom
        })
      )
      .toBeGreaterThanOrEqual(0)

    // The side column keeps the next steps in view (the phone copy sits after the text).
    await expect(page.getByRole("complementary").getByTestId("page-actions")).toBeVisible()
  })

  test("puts « Sur cette page » above the text on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/festival")

    const toc = page.getByRole("navigation", { name: "Sur cette page" })
    const firstHeading = page.locator("article h2").first()
    expect((await toc.boundingBox())!.y).toBeLessThan((await firstHeading.boundingBox())!.y)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow).toBe(0)
  })

  test("page is accessible via header navigation", async ({ page }) => {
    await page.goto("/")

    const festivalLink = page
      .getByLabel("Navigation principale")
      .getByRole("link", { name: "Le festival" })
    await festivalLink.click()

    await expect(page).toHaveURL(/\/festival/)
  })
})
