import { test, expect, type Page } from "@playwright/test"
import {
  credentialsFor,
  editorCredentials,
  loginAsEditor,
  loginAsLocalEditor,
  MISSING_EDITOR,
  MISSING_LOCAL_EDITOR,
} from "./helpers/admin"
import { hasDatabase, query, scopeLocalEditor } from "./helpers/db"

const AUTHOR = "E2E À traiter"

const publishedEventOf = async (department: string) => {
  const [event] = await query<{ id: string }>(
    `SELECT id FROM events WHERE department = $1 AND published ORDER BY slug LIMIT 1`,
    [department]
  )
  return event.id
}

/** A pending review dated first, so it is among the five the page shows. */
const insertReview = async (eventId: string, author: string) => {
  const [review] = await query<{ id: string }>(
    `INSERT INTO event_reviews (id, event_id, author_name, rating, comment, ai_verdict, ai_reason, created_at)
     VALUES (gen_random_uuid()::text, $1, $2, 4, 'Belle soirée aux chandelles', 'doubt', 'Avis court', '2000-01-01')
     RETURNING id`,
    [eventId, author]
  )
  return review.id
}

const reviewStatus = async (id: string) =>
  (await query<{ status: string }>(`SELECT status FROM event_reviews WHERE id = $1`, [id]))[0]
    ?.status

const reviewsSection = (page: Page) =>
  page.getByRole("region", { name: /Avis visiteurs à modérer/ })

/** Tests run in parallel: the exact button name tells their reviews apart. */
const publishButton = (page: Page, author: string) =>
  reviewsSection(page).getByRole("button", { name: `Publier l'avis de ${author}`, exact: true })

test.describe("Admin « À traiter »", () => {
  test.skip(!editorCredentials(), MISSING_EDITOR)

  test("opens on the queues, with the sync line and no volume counters", async ({ page }) => {
    await loginAsEditor(page)
    await page.goto("/fr/admin")
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { level: 1, name: "À traiter" })).toBeVisible()
    await expect(page.getByTestId("todo-sync")).toContainText("Synchronisation Tourinsoft")
    await expect(page.getByText("Événements publiés")).toHaveCount(0)

    await page.getByTestId("todo-sync").getByRole("link", { name: "Détails" }).click()
    await expect(page).toHaveURL(/\/fr\/admin\/stats#synchro$/)
    await expect(page.getByTestId("stats-volumes")).toContainText("Événements publiés")
  })

  test("a decision waits for the undo toast, then is saved", async ({ page }) => {
    test.skip(!hasDatabase(), "Needs DATABASE_URL to add a pending review")
    // Two 8 s undo windows.
    test.setTimeout(60_000)
    const id = await insertReview(await publishedEventOf("CALVADOS"), AUTHOR)
    try {
      await loginAsEditor(page)
      await page.goto("/fr/admin")
      await page.waitForLoadState("networkidle")
      const publish = publishButton(page, AUTHOR)

      await publish.click()
      await expect(publish).toHaveCount(0)
      await page.getByRole("button", { name: "Annuler" }).click()
      await expect(publish).toBeVisible()
      await page.waitForTimeout(9_000)
      expect(await reviewStatus(id)).toBe("PENDING")

      await publish.click()
      await expect.poll(() => reviewStatus(id), { timeout: 20_000 }).toBe("APPROVED")
    } finally {
      await query(`DELETE FROM event_reviews WHERE id = $1`, [id])
    }
  })

  test("the department filter narrows the queues and is remembered", async ({ page }) => {
    test.skip(!hasDatabase(), "Needs DATABASE_URL to add pending reviews")
    const manche = await insertReview(await publishedEventOf("MANCHE"), `${AUTHOR} Manche`)
    const eure = await insertReview(await publishedEventOf("EURE"), `${AUTHOR} Eure`)
    try {
      await loginAsEditor(page)
      await page.goto("/fr/admin")
      await page.waitForLoadState("networkidle")
      const filter = page.getByRole("navigation", { name: "Département" })
      await filter.getByRole("link", { name: "Manche" }).click()
      await expect(page).toHaveURL(/\/fr\/admin\?departement=50$/)
      await expect(filter.getByRole("link", { name: "Manche" })).toHaveAttribute(
        "aria-current",
        "true"
      )
      const section = reviewsSection(page)
      await expect(publishButton(page, `${AUTHOR} Manche`)).toBeVisible()
      await expect(publishButton(page, `${AUTHOR} Eure`)).toHaveCount(0)
      await expect(section.getByRole("link", { name: /Tout voir/ })).toHaveAttribute(
        "href",
        /\/fr\/admin\/reviews\?departement=50$/
      )

      await page.goto("/fr/admin")
      await expect(filter.getByRole("link", { name: "Manche" })).toHaveAttribute(
        "aria-current",
        "true"
      )
      await filter.getByRole("link", { name: "Tous" }).click()
      await expect(publishButton(page, `${AUTHOR} Eure`)).toBeVisible()
    } finally {
      await query(`DELETE FROM event_reviews WHERE id IN ($1, $2)`, [manche, eure])
    }
  })

  test("a local editor only sees the queues of their department", async ({ page }) => {
    const credentials = credentialsFor("localEditor")
    test.skip(!credentials, MISSING_LOCAL_EDITOR)
    test.skip(!hasDatabase(), "Needs DATABASE_URL to scope the local editor")
    await scopeLocalEditor(credentials?.email ?? "")
    const orne = await insertReview(await publishedEventOf("ORNE"), `${AUTHOR} Orne`)
    // Not the Manche author of the filter test, which runs in parallel.
    const outOfScope = `${AUTHOR} Manche hors périmètre`
    const manche = await insertReview(await publishedEventOf("MANCHE"), outOfScope)
    try {
      await loginAsLocalEditor(page)
      // The Manche filter of another session does not widen a local editor's scope.
      await page.goto("/fr/admin?departement=50")
      await expect(publishButton(page, `${AUTHOR} Orne`)).toBeVisible()
      await expect(publishButton(page, outOfScope)).toHaveCount(0)
      await expect(page.getByRole("navigation", { name: "Département" })).toHaveCount(0)
      await expect(
        page.getByRole("region", { name: "Correction des textes importés" })
      ).toHaveCount(0)
    } finally {
      await query(`DELETE FROM event_reviews WHERE id IN ($1, $2)`, [orne, manche])
    }
  })

  test("icon-only list actions show their name as a tooltip", async ({ page }) => {
    await loginAsEditor(page)
    for (const list of ["events", "news"]) {
      await page.goto(`/fr/admin/${list}`)
      const actions = page.locator("tbody [aria-label]:is(a, button)")
      expect(await actions.count()).toBeGreaterThan(0)
      for (const action of await actions.all()) {
        await expect(action).toHaveAttribute("title", (await action.getAttribute("aria-label"))!)
      }
    }
  })
})
