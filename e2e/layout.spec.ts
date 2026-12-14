import { test, expect } from "@playwright/test"

test.describe("Global layout", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/")
  })

  test("header displays logo and navigation links", async ({ page }) => {
    const header = page.locator("header")
    await expect(header).toBeVisible()
    await expect(header.getByText("Pierres en Lumières").first()).toBeVisible()

    // Desktop nav links (hidden on mobile, visible on lg)
    const nav = header.locator('nav[aria-label="Navigation principale"]')
    await expect(nav.getByText("Accueil")).toBeVisible()
    await expect(nav.getByText("Programme")).toBeVisible()
    await expect(nav.getByText("Actualités")).toBeVisible()
    await expect(nav.getByText("Le festival")).toBeVisible()
    await expect(nav.getByText("Contact")).toBeVisible()
  })

  test("the language link keeps the page's filters", async ({ page }) => {
    await page.goto("/fr/evenements?dept=calvados")
    const english = page.locator("[data-header-utility]").getByRole("link", { name: "English" })
    await expect(english).toHaveAttribute("hreflang", "en")
    await english.click()
    await page.waitForURL(/\/en\/evenements\?dept=calvados$/)
  })

  test("one search field on the programme", async ({ page }) => {
    await page.goto("/fr/evenements")
    await expect(page.getByRole("search")).toHaveCount(1)
    await page.goto("/fr/actualites")
    await expect(page.locator("header").getByRole("search")).toBeVisible()
  })

  test("the utility strip holds accessibility, language and search", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto("/fr/actualites")
    const strip = page.locator("[data-header-utility]")
    const accessibility = strip.getByRole("button", { name: "Accessibilité" })
    const english = strip.getByRole("link", { name: "English" })
    for (const control of [accessibility, english]) {
      await expect(control).toBeVisible()
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    await expect(accessibility).toHaveAttribute("aria-haspopup", "dialog")

    await strip.getByRole("searchbox", { name: "Rechercher un événement" }).fill("église")
    await page.keyboard.press("Enter")
    await page.waitForURL(/\/fr\/evenements\?search=/)
  })

  test("phones keep the accessibility and language labels in view", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/fr/actualites")
    const strip = page.locator("[data-header-utility]")
    await expect(strip.getByRole("button", { name: "Accessibilité" })).toBeVisible()
    await expect(strip.getByRole("link", { name: "English" })).toBeVisible()
    // The menu has its own search field: the strip leaves it out.
    await expect(strip.getByRole("search")).toBeHidden()
    await expect(
      page.locator("[data-header-bar]").getByRole("link", { name: /^Mon parcours/ })
    ).toBeVisible()
  })

  test("the parcours link is labelled from tablets", async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 })
    await page.goto("/fr/actualites")
    const link = page.locator("[data-header-bar]").getByRole("link", { name: /^Mon parcours/ })
    await expect(link).toContainText("Mon parcours")
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })

  test("the sticky header keeps 65px and never hides the focused element", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto("/fr/festival")
    await page.mouse.wheel(0, 600)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
    const header = page.locator("[data-site-header]")
    // The utility strip slides above the viewport: only the main bar stays.
    await expect.poll(async () => (await header.boundingBox())!.y).toBeLessThan(0)
    const box = (await header.boundingBox())!
    const visible = box.y + box.height
    expect(visible).toBeLessThanOrEqual(66)
    const offset = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
    )
    expect(offset).toBeGreaterThanOrEqual(visible)

    // Tabbing back into the strip brings it into view.
    await page
      .locator("[data-header-utility]")
      .getByRole("button", { name: "Accessibilité" })
      .focus()
    await expect.poll(async () => (await header.boundingBox())!.y).toBe(0)
  })

  test("header has CTA button", async ({ page }) => {
    const header = page.locator("header")
    await expect(header.getByRole("link", { name: "Inscrire un événement" })).toBeVisible()
  })

  test("footer displays navigation", async ({ page }) => {
    const footer = page.locator("footer")
    await expect(footer).toBeVisible()
    await expect(footer.getByRole("link", { name: /Pierres en Lumières/ }).first()).toBeVisible()
    await expect(footer.getByText("Navigation")).toBeVisible()
    await expect(footer.getByRole("heading", { name: "Contact" })).toBeVisible()
  })

  test("footer has social links", async ({ page }) => {
    const footer = page.locator("footer")
    await expect(footer.getByLabel("Facebook")).toBeVisible()
    await expect(footer.getByLabel("Instagram")).toBeVisible()
  })

  test("footer credits the developer discreetly, in each language", async ({ page }) => {
    const credit = page.locator("footer").getByText(/Site développé par/)
    await expect(credit).toBeVisible()
    await expect(credit.getByRole("link", { name: "Cédric Freret" })).toHaveAttribute(
      "href",
      "https://cedric-freret.fr/"
    )
    await expect(credit.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/cedric-freret"
    )

    await page.goto("/en")
    await expect(page.locator("footer").getByText(/Site built by/)).toBeVisible()
  })

  test("skip-nav link is attached and becomes visible on focus", async ({ page }) => {
    const skipNav = page.getByText("Aller au contenu principal")
    await expect(skipNav).toBeAttached()

    await skipNav.focus()
    await expect(skipNav).toBeVisible()
  })

  test("skip links are painted on screen when tabbed to", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto("/fr")
    const isPainted = (name: string) =>
      page.evaluate((label) => {
        const el = document.activeElement as HTMLElement | null
        if (!el || el.textContent?.trim() !== label) return false
        const box = el.getBoundingClientRect()
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        return box.height >= 24 && (hit === el || el.contains(hit))
      }, name)

    await page.keyboard.press("Tab")
    expect(await isPainted("Aller au contenu principal")).toBe(true)
    await page.keyboard.press("Tab")
    expect(await isPainted("Aller à la navigation du pied de page")).toBe(true)

    await page.keyboard.press("Shift+Tab")
    await page.keyboard.press("Enter")
    await expect(page.locator("#main-content")).toBeFocused()
  })

  test("navigation links have correct locale-prefixed hrefs", async ({ page }) => {
    const nav = page.locator('nav[aria-label="Navigation principale"]')
    await expect(nav.getByText("Accueil")).toHaveAttribute("href", /^\/fr\/?$/)
    await expect(nav.getByText("Programme")).toHaveAttribute("href", /\/evenements$/)
    await expect(nav.getByText("Actualités")).toHaveAttribute("href", /\/actualites$/)
    await expect(nav.getByText("Le festival")).toHaveAttribute("href", /\/festival$/)
    await expect(nav.getByText("Contact")).toHaveAttribute("href", /\/contact$/)
  })

  test("active page link is highlighted", async ({ page }) => {
    // On homepage, "Accueil" should have aria-current="page"
    const nav = page.locator('nav[aria-label="Navigation principale"]')
    const homeLink = nav.getByText("Accueil")
    await expect(homeLink).toHaveAttribute("aria-current", "page")
  })
})

test.describe("Mobile navigation", () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test("mobile menu opens and displays links", async ({ page }) => {
    await page.goto("/")

    // Desktop nav should be hidden on mobile
    const desktopNav = page.locator('nav[aria-label="Navigation principale"]')
    await expect(desktopNav).toBeHidden()

    // Mobile menu button should be visible
    const menuButton = page.getByLabel("Ouvrir le menu")
    await expect(menuButton).toBeVisible()

    // Open mobile menu
    await menuButton.click()

    // Mobile nav sheet content appears
    const sheetContent = page.locator("#mobile-nav")
    await expect(sheetContent).toBeVisible()
    await expect(sheetContent.getByRole("link", { name: "Accueil" })).toBeVisible()
    await expect(sheetContent.getByRole("link", { name: "Programme" })).toBeVisible()
    // The visitor's parcours is reachable from the menu too, not only through the header icon.
    await expect(
      sheetContent.getByRole("link", { name: "Mon parcours", exact: true })
    ).toBeVisible()
  })

  test("mobile menu closes on link click", async ({ page }) => {
    await page.goto("/")

    const menuButton = page.getByLabel("Ouvrir le menu")
    await menuButton.click()

    const sheetContent = page.locator("#mobile-nav")
    await expect(sheetContent).toBeVisible()

    // Click a nav link
    await sheetContent.getByRole("link", { name: "Contact" }).click()

    // Menu should close (sheet is removed from DOM or hidden)
    await expect(sheetContent).toBeHidden()
  })
})
