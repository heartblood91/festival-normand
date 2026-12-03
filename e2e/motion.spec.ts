import { test, expect, type Page } from "@playwright/test"
import { NO_MAP, showMap, showMapButton } from "./helpers/map"

// No scroll reveal, page fade or counting numbers (design audit T06); the map markers
// keep their hover feedback, off under prefers-reduced-motion (RGAA 13.8).

/** Animations or transitions still playing, ignoring the zero-length ones the reduced-motion rule leaves. */
const runningAnimations = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => {
        const duration = Number(animation.effect?.getComputedTiming().duration ?? 0)
        return animation.playState === "running" && duration > 1
      })
      .map((animation) => {
        const target = (animation.effect as KeyframeEffect | null)?.target
        const name =
          animation instanceof CSSAnimation
            ? animation.animationName
            : animation instanceof CSSTransition
              ? animation.transitionProperty
              : "script"
        return `${name} on ${target?.tagName.toLowerCase()}.${String(target?.className).slice(0, 60)}`
      })
  )

const scrollThrough = (page: Page) =>
  page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
  })

test.describe("motion: reduced", () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }))

  for (const path of [
    "/fr",
    "/fr/evenements",
    "/fr/actualites",
    "/fr/evenement/illumination-abbaye-aux-hommes",
    "/fr/parcours",
  ]) {
    test(`${path} plays no animation and hides nothing`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })
      await scrollThrough(page)
      expect(await runningAnimations(page)).toEqual([])
      await expect(page.locator('[data-reveal="hidden"]')).toHaveCount(0)
      const hiddenSections = await page.$$eval(
        "main section",
        (sections) => sections.filter((section) => getComputedStyle(section).opacity !== "1").length
      )
      expect(hiddenSections).toBe(0)
    })
  }

  test("the countdown shows its final value at once", async ({ page }) => {
    await page.goto("/fr")
    const countdown = page.getByTestId("hero-countdown")
    test.skip((await countdown.count()) === 0, "No countdown outside the run-up to the festival")
    const final = await countdown.getAttribute("data-value")
    await expect(countdown).toHaveText(final ?? "")
  })
})

test.describe("motion: allowed", () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "no-preference" }))

  test("nothing waits for a scroll to appear and the countdown is plain text", async ({ page }) => {
    await page.goto("/fr", { waitUntil: "networkidle" })
    await expect(page.locator("[data-reveal]")).toHaveCount(0)
    const countdown = page.getByTestId("hero-countdown")
    if ((await countdown.count()) > 0) {
      await expect(countdown).toHaveText((await countdown.getAttribute("data-value")) ?? "")
    }
  })

  test("event cards have no glow, only the focus outline", async ({ page }) => {
    await page.goto("/fr/evenements?edition=all")
    const card = page.locator('main a[href*="/evenement/"]').first()
    await card.hover()
    expect(await card.evaluate((element) => getComputedStyle(element).boxShadow)).toBe("none")
    await page.mouse.move(0, 0)
    await page.keyboard.press("Tab")
    await card.focus()
    const outline = await card.evaluate((element) => getComputedStyle(element).outlineStyle)
    expect(outline).toBe("solid")
  })

  test("map markers grow and glow on hover and focus", async ({ page }) => {
    await page.goto("/fr/evenement/illumination-abbaye-aux-hommes")
    test.skip((await showMapButton(page).count()) === 0, NO_MAP)
    await showMap(page)
    // The map only loads as it nears the viewport.
    await page.getByRole("region", { name: "Y aller" }).scrollIntoViewIfNeeded()
    const marker = page.locator(".pel-map-target").first()
    test.skip(
      !(await marker.waitFor({ timeout: 10_000 }).then(
        () => true,
        () => false
      )),
      "The map did not load (no Mapbox access)"
    )
    const dot = marker.locator("span").first()
    // The map was opened with a click: back to the keyboard so focus shows as it would.
    await page.keyboard.press("Tab")
    await marker.focus()
    await expect.poll(() => dot.evaluate((e) => getComputedStyle(e).transform)).not.toBe("none")
    await expect
      .poll(() => dot.evaluate((e) => getComputedStyle(e).boxShadow))
      .toContain("rgba(240, 144, 74")
  })
})
