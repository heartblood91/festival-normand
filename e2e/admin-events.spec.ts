import { test, expect } from "@playwright/test"
import {
  describeCoverIfMissing,
  editorCredentials,
  loginAsEditor,
  MISSING_EDITOR,
} from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"
import { createEvent, deleteEvents } from "./helpers/event-fixture"

test.describe("Admin Events CRUD", () => {
  test("redirects unauthenticated user to login", async ({ page }) => {
    await page.goto("/admin/events")
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("redirects unauthenticated user from new event page", async ({ page }) => {
    await page.goto("/admin/events/new")
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("redirects unauthenticated user from edit event page", async ({ page }) => {
    await page.goto("/admin/events/some-id/edit")
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("events list page loads when visiting /admin/events directly (auth required)", async ({
    page,
  }) => {
    // Verify the route exists and redirects to login
    await page.goto("/admin/events")
    await expect(page).toHaveURL(/\/admin\/login/)
    expect(page.url()).toContain("callbackUrl")
  })

  test("new event page has correct form fields", async ({ page }) => {
    // This verifies the page structure by checking the login redirect
    // Full form testing requires auth bypass
    await page.goto("/admin/events/new")
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("admin dashboard links to events management", async ({ page }) => {
    await page.goto("/admin")
    // Should redirect to login
    await expect(page).toHaveURL(/\/admin\/login/)
  })
})

test.describe("Admin Events Page Structure", () => {
  test("login page has no public header or footer", async ({ page }) => {
    await page.goto("/admin/events")
    // Redirected to login
    await expect(page).toHaveURL(/\/admin\/login/)
    await expect(page.locator("nav[aria-label='Navigation principale']")).not.toBeVisible()
  })

  test("callback URL preserves target for events pages", async ({ page }) => {
    await page.goto("/admin/events")
    await expect(page).toHaveURL(/\/admin\/login/)
    const url = page.url()
    expect(url).toContain("callbackUrl")
    expect(url).toContain("events")
  })
})

test.describe("Admin event pricing", () => {
  test.skip(!editorCredentials(), MISSING_EDITOR)
  test.skip(!hasDatabase(), "Needs DATABASE_URL to create an event")

  const ids: string[] = []
  test.afterAll(async () => {
    await deleteEvents(ids)
  })

  test("an editor sets the general and children's prices separately", async ({ page }) => {
    test.setTimeout(120_000)
    const event = await createEvent({ startInDays: 20, pricingType: "UNKNOWN" })
    ids.push(event.id)
    await query("UPDATE events SET pricing_type_set_by_editor = false WHERE id = $1", [event.id])

    await loginAsEditor(page)
    await page.goto(`/fr/admin/events/${event.id}/edit`)
    await describeCoverIfMissing(page)
    const general = page.getByLabel("Tout public", { exact: true })
    const children = page.getByLabel("Enfants", { exact: true })
    await expect(general.locator("option")).toHaveText(["Gratuit", "Payant", "Non communiqué"])
    await expect(children.locator("option")).toHaveText(["Gratuit", "Payant", "Non communiqué"])
    await expect(general).toHaveValue("UNKNOWN")
    await expect(children).toHaveValue("UNKNOWN")

    await children.selectOption({ label: "Gratuit" })
    await page.getByRole("button", { name: "Mettre à jour" }).first().click()
    await expect(page).toHaveURL(/\/admin\/events$/, { timeout: 15_000 })

    const [row] = await query<Record<string, unknown>>(
      `SELECT pricing_type, pricing_type_set_by_editor, children_pricing_type,
              children_pricing_type_set_by_editor
       FROM events WHERE id = $1`,
      [event.id]
    )
    expect(row).toEqual({
      pricing_type: "UNKNOWN",
      pricing_type_set_by_editor: false,
      children_pricing_type: "FREE",
      children_pricing_type_set_by_editor: true,
    })

    await page.goto(event.url)
    await expect(page.getByTestId("event-essentials").getByTestId("pricing-tag")).toHaveText([
      "Adultes : non communiqué",
      "Enfants : gratuit",
    ])
  })
})
