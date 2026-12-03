import { randomUUID } from "node:crypto"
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
import { createEvent, deleteEvents } from "./helpers/event-fixture"
import { MOCK_ALT } from "./helpers/mock-answers.mjs"

// Needs the app to use e2e/helpers/mock-openrouter.mjs (alt texts and spelling
// review). The bulk pricing and the register page need no AI.

const tag = () => randomUUID().slice(0, 6)

const eventRow = async <Row extends Record<string, unknown>>(id: string, columns: string) => {
  const [row] = await query<Row>(`SELECT ${columns} FROM events WHERE id = $1`, [id])
  return row
}

test.describe("Editor helpers: bulk pricing, AI alt texts, spelling, AI register", () => {
  test.skip(!editorCredentials(), MISSING_EDITOR)
  test.skip(!hasDatabase(), "Needs DATABASE_URL to write fixtures")

  const created: string[] = []
  const fixture = async (title: string, options: Parameters<typeof createEvent>[0]) => {
    const event = await createEvent(options)
    created.push(event.id)
    await query("UPDATE events SET title_fr = $2 WHERE id = $1", [event.id, title])
    return event
  }

  test.afterAll(async () => {
    await deleteEvents(created)
  })

  test.beforeEach(async ({ page }) => {
    await loginAsEditor(page)
  })

  test("« Définir le tarif » sets the price of the selected events in one click", async ({
    page,
  }) => {
    const name = `Tarif e2e ${tag()}`
    const first = await fixture(`${name} A`, { startInDays: 50, pricingType: "UNKNOWN" })
    const second = await fixture(`${name} B`, { startInDays: 51, pricingType: "UNKNOWN" })

    await page.goto(`/fr/admin/events?search=${encodeURIComponent(name)}`)
    await page.getByLabel(`Sélectionner ${name} A`).check()
    await page.getByLabel(`Sélectionner ${name} B`).check()
    await page.getByLabel("Tarif à définir").first().selectOption("FREE")
    await page.getByRole("button", { name: "Définir le tarif (2)" }).click()

    for (const { id } of [first, second]) {
      await expect
        .poll(() =>
          eventRow<{ pricing_type: string; pricing_type_set_by_editor: boolean }>(
            id,
            "pricing_type, pricing_type_set_by_editor"
          )
        )
        .toEqual({ pricing_type: "FREE", pricing_type_set_by_editor: true })
    }
  })

  test("a new cover is described by the AI at once, marked « Généré par IA »", async ({ page }) => {
    const { id } = await fixture(`Couverture e2e ${tag()}`, { startInDays: 52 })
    await page.goto(`/fr/admin/events/${id}/edit`)
    const cover = page.locator("div", { has: page.getByText("Image de couverture") }).last()
    const altFr = page.getByLabel("Texte alternatif (FR) *")
    const fileInput = cover.locator('input[type="file"]').first()
    // The file input only reacts once the form is hydrated. A file set before
    // that stays selected, and setting it again fires no change: clear it first.
    await expect(async () => {
      await fileInput.setInputFiles([])
      await fileInput.setInputFiles("public/images/seed/haras-du-pin.jpg")
      await expect(altFr).toBeVisible({ timeout: 5_000 })
    }).toPass({ timeout: 30_000 })

    await expect(altFr).toHaveValue(MOCK_ALT.fr, { timeout: 30_000 })
    await expect(page.getByLabel("Texte alternatif (EN)")).toHaveValue(MOCK_ALT.en)
    await expect(page.getByText("Généré par IA")).toBeVisible()

    await page.getByRole("button", { name: "Mettre à jour" }).first().click()
    await expect
      .poll(() =>
        eventRow<{ cover_image_alt_fr: string; cover_image_alt_by_ai: boolean }>(
          id,
          "cover_image_alt_fr, cover_image_alt_by_ai"
        )
      )
      .toEqual({ cover_image_alt_fr: MOCK_ALT.fr, cover_image_alt_by_ai: true })
  })

  test("the AI spelling review only proposes, and the editor applies it", async ({ page }) => {
    const suffix = tag()
    const { id } = await fixture(`Lanternes e2e ${suffix}`, { startInDays: 53 })
    await page.goto(`/fr/admin/events/${id}/edit`)
    await page.locator("#titleFr").fill(`Visite du chateau ${suffix}`)
    await page.getByRole("button", { name: "Mettre à jour" }).first().click()

    // The review runs after the save; the editor's text stays as typed.
    await expect
      .poll(() => eventRow<{ checked: boolean }>(id, "spelling_check IS NOT NULL AS checked"), {
        timeout: 20_000,
      })
      .toEqual({ checked: true })
    expect((await eventRow<{ title_fr: string }>(id, "title_fr")).title_fr).toBe(
      `Visite du chateau ${suffix}`
    )

    await page.goto(`/fr/admin/events/${id}/edit`)
    const panel = page.getByRole("region", { name: "Qualité de la fiche" })
    await expect(panel).toContainText("« chateau » → « château »")
    await panel.getByRole("button", { name: /^Corriger : L'IA propose 1 correction/ }).click()
    await expect(page.locator("#titleFr")).toHaveValue(`Visite du château ${suffix}`)
    await page.getByRole("button", { name: "Mettre à jour" }).first().click()

    await expect
      .poll(() => eventRow<{ title_fr: string }>(id, "title_fr"))
      .toEqual({ title_fr: `Visite du château ${suffix}` })
    await expect
      .poll(async () => {
        const [{ open }] = await query<{ open: string }>(
          `SELECT count(*) AS open FROM quality_issues
           WHERE event_id = $1 AND code = 'TEXT_SPELLING' AND dismissed_at IS NULL`,
          [id]
        )
        return Number(open)
      })
      .toBe(0)
  })

  test("the AI register page totals the recorded calls and exports them", async ({
    page,
    browser,
  }) => {
    const model = `e2e-register-${tag()}`
    const id = `e2e${randomUUID().replaceAll("-", "")}`
    await query(
      `INSERT INTO ai_usage (id, feature, provider, model, input_tokens, output_tokens,
         exact, cost_usd, duration_ms, success)
       VALUES ($1, 'alt-text', 'openrouter', $2, 12345, 678, true, 0, 900, true)`,
      [id, model]
    )
    const admin = credentialsFor("admin") ? await browser.newPage() : null
    try {
      await page.goto("/fr/admin/ia")
      await expect(page.getByRole("heading", { name: "Consommation IA" })).toBeVisible()
      await expect(page.getByRole("table", { name: "Consommation IA par fonction" })).toContainText(
        "Textes alternatifs"
      )
      // Editors see the AI as one service: no provider, model or register export.
      await expect(page.getByText(/openrouter/i)).toHaveCount(0)
      await expect(page.getByText(model)).toHaveCount(0)
      expect((await page.request.get("/api/admin/ai-usage/export")).status()).toBe(403)

      test.skip(!admin, MISSING_ADMIN)
      if (!admin) return
      await loginAsAdmin(admin)
      await admin.goto("/fr/admin/ia")
      const models = admin.getByRole("table", { name: "Consommation IA par fournisseur et modèle" })
      const row = models.getByRole("row").filter({ hasText: model })
      await expect(row).toContainText(/12\s345/)
      await expect(row).toContainText("678")
      await expect(row).toContainText("Modèle absent de la grille de prix")

      const csv = await admin.request.get("/api/admin/ai-usage/export")
      expect(csv.status()).toBe(200)
      expect(await csv.text()).toContain(model)
    } finally {
      await admin?.close()
      await query("DELETE FROM ai_usage WHERE id = $1", [id])
    }
  })
})
