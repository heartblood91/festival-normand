import AxeBuilder from "@axe-core/playwright"
import { test, expect, type Page } from "@playwright/test"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"
import { createEvent, deleteEvents } from "./helpers/event-fixture"

const blockingViolations = async (page: Page) =>
  (
    await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()
  ).violations
    .filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))
    .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`)

const reviewsSection = (page: Page) => page.getByRole("region", { name: "Avis des visiteurs" })

test.describe("Visitor reviews", () => {
  test.skip(!hasDatabase(), "Needs DATABASE_URL to create events at known dates")

  const events = {} as Record<"open" | "upcoming" | "closed", { id: string; url: string }>

  test.beforeAll(async () => {
    // Open: started yesterday. Upcoming: starts in 20 days. Closed: ended 60 days ago.
    events.open = await createEvent({ startInDays: -1, lengthDays: 1 })
    events.upcoming = await createEvent({ startInDays: 20 })
    events.closed = await createEvent({ startInDays: -61, lengthDays: 1 })
  })

  test.afterAll(async () => {
    // Reviews go with their event (ON DELETE CASCADE).
    await deleteEvents(Object.values(events).map((event) => event.id))
  })

  test("before the first day the form waits for the visit", async ({ page }) => {
    await page.goto(events.upcoming.url)
    const section = reviewsSection(page)
    await expect(section.locator("[data-review-state]")).toHaveAttribute(
      "data-review-state",
      "upcoming"
    )
    await expect(section).toContainText(/Les avis ouvriront le .+, après votre visite\./)
    await expect(page.getByRole("form", { name: "Donner mon avis" })).toHaveCount(0)
  })

  test("30 days after the last day the form is closed", async ({ page }) => {
    await page.goto(events.closed.url)
    await expect(reviewsSection(page)).toContainText("Les avis sont fermés pour cet événement.")
    await expect(page.getByRole("form", { name: "Donner mon avis" })).toHaveCount(0)
  })

  test("the open form shows the charter and explains its errors", async ({ page }) => {
    await page.goto(events.open.url)
    const form = page.getByRole("form", { name: "Donner mon avis" })
    await expect(form).toBeVisible()
    await expect(page.locator("#review-charter")).toBeVisible()
    await expect(form).toHaveAttribute("aria-describedby", "review-charter")
    expect(await blockingViolations(page)).toEqual([])

    await form.getByLabel("Votre avis").fill("Bof")
    await form.getByRole("button", { name: "Envoyer mon avis" }).click()
    await expect(form.getByRole("alert")).toContainText("Certains champs")
    await expect(form.getByRole("alert")).toBeFocused()
    await expect(form.getByLabel("Votre avis")).toHaveAttribute("aria-invalid", "true")
    await expect(form.getByText("Écrivez au moins 10 caractères.")).toBeVisible()
    await expect(form.getByLabel("Votre avis")).toHaveValue("Bof")
  })

  test("a visitor with the preview parameter sees the real state", async ({ page }) => {
    await page.goto(`${events.closed.url}?apercu-avis=ouvert`)
    await page.waitForLoadState("networkidle")
    const section = reviewsSection(page)
    await expect(section.locator("[data-review-state]")).toHaveAttribute(
      "data-review-state",
      "closed"
    )
    await expect(section).not.toContainText("Aperçu éditeur")
    await expect(section.locator("[data-review-samples]")).toHaveCount(0)
    await expect(page.getByRole("form", { name: "Donner mon avis" })).toHaveCount(0)
  })

  test.describe("with an editor", () => {
    test.skip(!editorCredentials(), MISSING_EDITOR)

    test("the preview shows each state and never sends anything", async ({ page }) => {
      await loginAsEditor(page)
      const section = reviewsSection(page)

      await page.goto(`${events.closed.url}?apercu-avis=a-venir`)
      await expect(section).toContainText("Aperçu éditeur")
      await expect(section).toContainText("avis à venir")
      await expect(section).toContainText("Les avis ouvriront le")

      await page.goto(`${events.upcoming.url}?apercu-avis=ferme`)
      await expect(section).toContainText("avis fermés")
      await expect(section).toContainText("Les avis sont fermés pour cet événement.")

      await page.goto(`${events.closed.url}?apercu-avis=ouvert`)
      await expect(section).toContainText("Aperçu éditeur")
      await expect(section.locator("[data-review-samples] li")).toHaveCount(3)
      await expect(section.locator("[data-review-samples]")).toContainText("Exemple")

      const form = page.getByRole("form", { name: "Donner mon avis" })
      await form.getByRole("radio", { name: "5 sur 5" }).locator("..").click()
      await form.getByLabel("Votre avis").fill("Un aperçu qui ne doit jamais être enregistré.")
      await form.getByLabel("Prénom ou pseudonyme").fill("Aperçu e2e")
      await form.getByRole("button", { name: "Envoyer mon avis" }).click()
      await expect(form.getByRole("status")).toHaveText("Aperçu : rien n’a été envoyé.")

      const stored = await query("SELECT 1 FROM event_reviews WHERE event_id = $1", [
        events.closed.id,
      ])
      expect(stored).toHaveLength(0)
    })

    test("a review appears only once an editor publishes it", async ({ page, browser }) => {
      test.setTimeout(120_000)
      const author = `Visiteur e2e ${Date.now()}`
      const comment = "Une soirée magique, les façades illuminées étaient superbes."

      const visitor = await browser.newPage()
      try {
        await visitor.goto(events.open.url)
        const form = visitor.getByRole("form", { name: "Donner mon avis" })
        // The radio is visually hidden: pick the rating through its label, like a mouse user.
        await form.getByRole("radio", { name: "4 sur 5" }).locator("..").click()
        await expect(form.getByRole("radio", { name: "4 sur 5" })).toBeChecked()
        await form.getByLabel("Votre avis").fill(comment)
        await form.getByLabel("Prénom ou pseudonyme").fill(author)
        await form.getByRole("button", { name: "Envoyer mon avis" }).click()
        await expect(visitor.getByText("Merci pour votre avis !")).toBeFocused()

        await visitor.goto(events.open.url)
        await expect(visitor.getByText(author)).toHaveCount(0)

        await loginAsEditor(page)
        await page.goto("/fr/admin/reviews")
        const card = page.getByRole("article", { name: `Avis de ${author}` })
        await expect(card).toContainText(comment)
        await expect(card).toContainText("4/5")
        expect(await blockingViolations(page)).toEqual([])
        await card.getByRole("button", { name: /^Publier/ }).click()
        await expect(card).toHaveCount(0)

        await expect(async () => {
          await visitor.goto(events.open.url)
          await expect(visitor.getByText(author)).toBeVisible({ timeout: 2_000 })
        }).toPass({ timeout: 30_000 })
        await expect(
          visitor.getByRole("img", { name: /^Note moyenne : [\d,]+ sur 5$/ })
        ).toBeVisible()
      } finally {
        await visitor.close()
      }
    })
  })
})
