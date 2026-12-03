import { test, expect } from "@playwright/test"
import {
  credentialsFor,
  editorCredentials,
  loginAsAdmin,
  loginAsEditor,
  MISSING_ADMIN,
  MISSING_EDITOR,
} from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"
import { LEGACY_PLACE, LEGACY_SITES } from "./helpers/mock-answers.mjs"

// R1: sites published on the v1 site (pierresenlumieres.fr) but missing here are
// recovered from the admin, without database access: dry-run list, drafts only,
// idempotent. The page reads the public v1 API (GET only), so the import runs only
// when E2E_LEGACY_API=1 allows it to call the old site, or against
// e2e/helpers/mock-legacy-api.mjs (E2E_MOCK_LEGACY_API=1). Admins only.

test.describe("admin: sites to recover", () => {
  test("editors are sent back to the admin home", async ({ page }) => {
    test.skip(!editorCredentials(), MISSING_EDITOR)
    await loginAsEditor(page)
    for (const path of ["/fr/admin/recovery", "/fr/admin/users"]) {
      await page.goto(path)
      await expect(page).toHaveURL(/\/fr\/admin$/)
    }
  })

  test("an admin imports a missing v1 site as a draft, once", async ({ page }) => {
    test.skip(!credentialsFor("admin"), MISSING_ADMIN)
    test.skip(!hasDatabase(), "Needs DATABASE_URL to check the created draft")
    test.skip(!process.env.E2E_LEGACY_API, "Calls the old site's live API: set E2E_LEGACY_API=1")
    test.setTimeout(180_000)
    await loginAsAdmin(page)
    await page.goto("/fr/admin/recovery")
    await expect(page.getByRole("heading", { level: 1, name: "Sites à récupérer" })).toBeVisible()
    await expect(
      page.getByRole("navigation", { name: "Édition de l'ancien site" }).getByRole("link", {
        name: "2026",
      })
    ).toHaveAttribute("aria-current", "page")

    const rows = page.getByTestId("recovery-row")
    const before = await rows.count()
    test.skip(before === 0, "Nothing left to recover from v1 2026")
    await expect(page.getByTestId("recovery-missing")).toHaveText(String(before))

    const first = rows.first()
    const tourinsoftId = await first.getAttribute("data-tourinsoft-id")
    const submit = page.getByRole("button", { name: /^Importer en brouillon/ })
    await expect(submit).toBeDisabled()
    await first.getByRole("checkbox").check()
    await expect(submit).toHaveText("Importer en brouillon (1)")

    try {
      await submit.click()
      await expect(page.getByRole("status")).toHaveText(/^1 site importé en brouillon\./, {
        timeout: 60_000,
      })
      const [created] = await query<{ published: boolean; slug: string }>(
        "select published, slug from events where tourinsoft_id = $1",
        [tourinsoftId]
      )
      expect(created?.published).toBe(false)
      const publicPage = await page.request.get(`/fr/evenement/${created.slug}`)
      expect(publicPage.status()).toBe(404)

      await page.reload()
      await expect(page.locator(`[data-tourinsoft-id="${tourinsoftId}"]`)).toHaveCount(0)
      await expect(rows).toHaveCount(before - 1)
    } finally {
      // Local fixture only: the app itself never deletes an event.
      await query("delete from events where tourinsoft_id = $1 and published = false", [
        tourinsoftId,
      ])
    }
  })

  test("a site at the place of another event is not taken for it, and a duplicate can be forced", async ({
    page,
  }) => {
    test.skip(!credentialsFor("admin"), MISSING_ADMIN)
    test.skip(!hasDatabase(), "Needs DATABASE_URL to create the local event")
    test.skip(
      !process.env.E2E_MOCK_LEGACY_API,
      "Needs the app started with LEGACY_API_URL on e2e/helpers/mock-legacy-api.mjs (E2E_MOCK_LEGACY_API=1)"
    )
    const [visit, concert] = LEGACY_SITES
    const local = {
      id: "e2erecoverylocalvisit",
      title: "Visite guidée de la chapelle Saint-Germain",
    }
    const cleanup = async () => {
      await query("delete from events where id = $1 or tourinsoft_id = any($2)", [
        local.id,
        LEGACY_SITES.map((site) => site.id),
      ])
    }
    await cleanup()
    await query(
      `INSERT INTO events (id, slug, title_fr, description_fr, location, city, postal_code,
         department, category, date_start, latitude, longitude, published, created_at, updated_at)
       VALUES ($1, $1, $2, 'Visite locale.', 'Chapelle', $3, '50270', 'MANCHE', 'VISITES',
         $4::date, $5, $6, false, now(), now())`,
      [
        local.id,
        local.title,
        LEGACY_PLACE.city,
        LEGACY_PLACE.day,
        LEGACY_PLACE.latitude,
        LEGACY_PLACE.longitude,
      ]
    )
    try {
      await loginAsAdmin(page)
      await page.goto("/fr/admin/recovery?year=2026")
      await page.waitForLoadState("networkidle")

      // The concert stays to recover although a visit exists at the same chapel, same day.
      await expect(
        page.locator(`[data-testid="recovery-row"][data-tourinsoft-id="${concert.id}"]`)
      ).toBeVisible()
      await page.getByText(/^Déjà présents selon le rapprochement/).click()
      const duplicate = page.locator(
        `[data-testid="recovery-duplicate"][data-tourinsoft-id="${visit.id}"]`
      )
      await expect(duplicate).toContainText(visit.title)
      await expect(duplicate.getByRole("link", { name: local.title })).toHaveAttribute(
        "href",
        `/fr/admin/events/${local.id}/edit`
      )
      await expect(duplicate).toContainText("non publié")

      await duplicate.getByRole("checkbox", { name: /Importer quand même/ }).check()
      const submit = page.getByRole("button", { name: /^Importer en brouillon/ })
      await expect(submit).toHaveText("Importer en brouillon (1)")
      await submit.click()
      await expect(page.getByRole("status")).toHaveText(/^1 site importé en brouillon\./, {
        timeout: 60_000,
      })
      const [created] = await query<{ published: boolean; email: string; website: string }>(
        "select published, email, website from events where tourinsoft_id = $1",
        [visit.id]
      )
      // The old site's contacts are normalized so the draft saves in the form.
      expect(created).toEqual({
        published: false,
        email: "a@example.org",
        website: "https://example.org",
      })
      await page.reload()
      await expect(page.locator(`[data-tourinsoft-id="${visit.id}"]`)).toHaveCount(0)
    } finally {
      // Local fixtures only: the app itself never deletes an event.
      await cleanup()
    }
  })

  test("the batch is capped and an empty selection cannot be sent", async ({ page }) => {
    test.skip(!credentialsFor("admin"), MISSING_ADMIN)
    test.skip(
      !process.env.E2E_LEGACY_API && !process.env.E2E_MOCK_LEGACY_API,
      "Reads the old site's API: set E2E_LEGACY_API=1 or use the mock"
    )
    test.setTimeout(120_000)
    await loginAsAdmin(page)
    await page.goto("/fr/admin/recovery")
    const rows = page.getByTestId("recovery-row")
    test.skip((await rows.count()) <= 20, "Needs more than 20 sites to recover")
    await page.getByRole("button", { name: "Cocher les 20 premiers" }).click()
    await expect(page.getByRole("button", { name: /^Importer en brouillon/ })).toHaveText(
      "Importer en brouillon (20)"
    )
    await expect(rows.nth(20).getByRole("checkbox")).toBeDisabled()
    await page.getByRole("button", { name: "Tout décocher" }).click()
    await expect(page.getByRole("button", { name: /^Importer en brouillon/ })).toBeDisabled()
  })
})
