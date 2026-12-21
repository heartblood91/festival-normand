import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { test, expect } from "@playwright/test"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"
import { createEvent, deleteEvents } from "./helpers/event-fixture"

// Fixtures are written in SQL: only a re-check stores their quality issues.
const recheck = (...eventIds: string[]) =>
  execFileSync("pnpm", ["-s", "tsx", "scripts/scan-quality.ts", ...eventIds], { stdio: "pipe" })

const titleOf = async (id: string) => {
  const [{ title_fr }] = await query<{ title_fr: string }>(
    "SELECT title_fr FROM events WHERE id = $1",
    [id]
  )
  return title_fr
}

test.describe("Content quality: fixes that wait for the editor", () => {
  test.skip(!editorCredentials(), MISSING_EDITOR)
  test.skip(!hasDatabase(), "Needs DATABASE_URL to write fixtures")

  test.beforeEach(async ({ page }) => {
    await loginAsEditor(page)
  })

  test.describe("Tourinsoft changes on editor-owned fields", () => {
    test.describe.configure({ mode: "serial" })
    let event: { id: string; title: string }

    test.beforeAll(async () => {
      const { id } = await createEvent({ startInDays: 40 })
      const title = await titleOf(id)
      event = { id, title }
      await query(
        "UPDATE events SET editor_edited_fields = ARRAY['titleFr', 'location'] WHERE id = $1",
        [id]
      )
      const insert = `INSERT INTO tourinsoft_changes
        (id, event_id, field, previous_value, editor_value, upstream_value, status, detected_at, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', now(), now(), now())`
      await query(insert, [
        `e2e${randomUUID()}`,
        id,
        "location",
        "Abbaye",
        "Abbaye aux Hommes",
        "Église Saint-Étienne",
      ])
      await query(insert, [
        `e2e${randomUUID()}`,
        id,
        "titleFr",
        "Ancien titre",
        title,
        "Titre venu de Tourinsoft",
      ])
    })

    test.afterAll(async () => {
      await deleteEvents([event.id])
    })

    test("the editor accepts one Tourinsoft value and keeps their own for the other", async ({
      page,
    }) => {
      await page.goto(`/fr/admin/events/${event.id}/edit`)
      const panel = page.getByRole("region", { name: "Modifications Tourinsoft à valider (2)" })
      await expect(panel).toContainText("Église Saint-Étienne")
      await expect(panel).toContainText("Titre venu de Tourinsoft")

      await panel.getByRole("button", { name: "Prendre la version Tourinsoft (Lieu)" }).click()
      await expect(
        page.getByRole("region", { name: "Modifications Tourinsoft à valider (1)" })
      ).toBeVisible()
      const [accepted] = await query<{ location: string }>(
        "SELECT location FROM events WHERE id = $1",
        [event.id]
      )
      expect(accepted.location).toBe("Église Saint-Étienne")

      await page
        .getByRole("region", { name: "Modifications Tourinsoft à valider (1)" })
        .getByRole("button", { name: "Garder la version en ligne (Titre)" })
        .click()
      await expect(page.getByRole("region", { name: /^Modifications Tourinsoft/ })).toHaveCount(0)
      expect(await titleOf(event.id)).toBe(event.title)
      const statuses = await query<{ field: string; status: string }>(
        "SELECT field, status FROM tourinsoft_changes WHERE event_id = $1 ORDER BY field",
        [event.id]
      )
      expect(statuses).toEqual([
        { field: "location", status: "ACCEPTED" },
        { field: "titleFr", status: "KEPT" },
      ])
    })
  })

  test.describe("End date before the start", () => {
    test.describe.configure({ mode: "serial" })
    let eventId: string

    test.beforeAll(async () => {
      ;({ id: eventId } = await createEvent({ startInDays: 30 }))
      // A bulk move to 2027 left the Sunday end in 2026.
      await query(
        "UPDATE events SET date_start = '2027-05-29 10:00', date_end = '2026-05-31 10:00' WHERE id = $1",
        [eventId]
      )
      recheck(eventId)
    })

    test.afterAll(async () => {
      await deleteEvents([eventId])
    })

    test("the panel explains the cause and the fix moves the end into the start's weekend", async ({
      page,
    }) => {
      await page.goto(`/fr/admin/events/${eventId}/edit`)
      const panel = page.getByRole("region", { name: "Qualité de la fiche" })
      await expect(panel).toContainText(
        "La date de fin (dimanche 31 mai 2026) est avant la date de début (samedi 29 mai 2027)"
      )
      await expect(panel).toContainText(
        "Cause probable : la date de début a été reportée sur l'édition 2027"
      )
      await expect(panel).toContainText("met la fin au dimanche 30 mai 2027")
      await expect(panel).toContainText("Proposition : « dimanche 30 mai 2027 »")

      await panel.getByRole("button", { name: /^Corriger : La date de fin/ }).click()
      await expect(page.locator("#dateEnd")).toHaveValue("2027-05-30")
      await page.getByRole("button", { name: "Mettre à jour" }).first().click()
      await expect(page).toHaveURL(/\/admin\/events(\?|$)/, { timeout: 15_000 })

      const [row] = await query<{ ordered: boolean }>(
        "SELECT date_end >= date_start AS ordered FROM events WHERE id = $1",
        [eventId]
      )
      expect(row.ordered).toBe(true)
      await page.goto(`/fr/admin/events/${eventId}/edit`)
      await expect(panel).not.toContainText("est avant la date de début")
    })
  })

  test.describe("Quality assistant proposals", () => {
    test.describe.configure({ mode: "serial" })
    test.skip(
      !process.env.E2E_MOCK_OPENROUTER,
      "Needs the app started against e2e/helpers/mock-openrouter.mjs (E2E_MOCK_OPENROUTER=1)"
    )
    let event: { id: string; title: string }

    test.beforeAll(async () => {
      const { id } = await createEvent({ startInDays: 35 })
      await query(
        `UPDATE events SET
           description_fr = '<p>Rendez-vous à 20h30 devant le portail. Réservation : visites@abbaye-e2e.fr</p>',
           time_start = NULL, email = NULL, phone = NULL, website = NULL
         WHERE id = $1`,
        [id]
      )
      recheck(id)
      event = { id, title: await titleOf(id) }
    })

    test.afterAll(async () => {
      await deleteEvents([event.id])
    })

    test("a search on the edit page proposes sourced values and the editor validates one", async ({
      page,
    }) => {
      await page.goto(`/fr/admin/events/${event.id}/edit`)
      const panel = page.getByRole("region", { name: /^Assistant de correction/ })
      await expect(panel).toContainText("rien n'est modifié sans votre validation")
      await panel.getByRole("button", { name: "Chercher des propositions" }).click()
      await expect(
        page.getByText(/^2 propositions, 3 valeurs introuvables\. 1 appel IA/)
      ).toBeVisible({
        timeout: 30_000,
      })

      const time = panel.getByRole("listitem").filter({ hasText: "Heure de début" })
      await expect(time).toContainText("« 20:30 »")
      await expect(time).toContainText("Fiche de l'événement")
      await expect(time).toContainText("« Rendez-vous à 20h30 devant le portail »")
      await expect(time).toContainText("élevée (90 %)")
      // Model names are for admins only (the AI ledger page).
      await expect(time).not.toContainText("mock/quality-assistant")
      // A quote that is not in the sheet is dropped, whatever the model says.
      await expect(panel.getByRole("listitem").filter({ hasText: "02 31 00 00 00" })).toHaveCount(0)
      await panel.getByText(/^Introuvable :/).click()
      await expect(panel).toContainText("Aucune source ne donne cette valeur.")

      const [before] = await query<{ time_start: string | null }>(
        "SELECT time_start FROM events WHERE id = $1",
        [event.id]
      )
      expect(before.time_start).toBeNull()

      await time.getByRole("button", { name: "Valider : Heure de début" }).click()
      await expect(page.getByText("1 proposition validée.")).toBeVisible()
      const [after] = await query<{ time_start: string; editor_edited_fields: string[] }>(
        "SELECT time_start, editor_edited_fields FROM events WHERE id = $1",
        [event.id]
      )
      expect(after.time_start).toBe("20:30")
      expect(after.editor_edited_fields).toContain("timeStart")
      await expect(page.getByRole("region", { name: "Qualité de la fiche" })).not.toContainText(
        "L'heure de début n'est pas renseignée."
      )
      await expect(panel.getByRole("listitem").filter({ hasText: "Heure de début" })).toHaveCount(0)
    })

    test("the proposals tab rejects a proposal without touching the event", async ({ page }) => {
      await page.goto("/fr/admin/qualite?vue=propositions&champ=email")
      await expect(
        page.getByRole("link", { name: /^Propositions de l'assistant/ })
      ).toHaveAttribute("aria-current", "page")
      // Model names are provider details, kept for admins.
      await expect(
        page.getByRole("region", { name: "Chercher dans plusieurs fiches" })
      ).toBeVisible()
      await expect(
        page.getByRole("region", { name: "Chercher dans plusieurs fiches" })
      ).not.toContainText("Modèle :")
      const item = page
        .getByRole("list", { name: "Propositions" })
        .getByRole("listitem")
        .filter({ hasText: event.title })
      await expect(item).toContainText("« visites@abbaye-e2e.fr »")
      await item.getByRole("button", { name: `Rejeter : E-mail (${event.title})` }).click()
      await expect(page.getByText("1 proposition écartée.")).toBeVisible()
      await expect(item).toHaveCount(0)

      const [row] = await query<{ email: string | null }>(
        "SELECT email FROM events WHERE id = $1",
        [event.id]
      )
      expect(row.email).toBeNull()

      await page.goto("/fr/admin/qualite?vue=propositions&statut=introuvable&champ=phone")
      await expect(
        page
          .getByRole("list", { name: "Valeurs introuvables" })
          .getByRole("listitem")
          .filter({ hasText: event.title })
      ).toContainText("Sources consultées : Fiche de l'événement")
    })

    test("a new search does not bring a rejected value back", async ({ page }) => {
      await page.goto(`/fr/admin/events/${event.id}/edit`)
      const panel = page.getByRole("region", { name: /^Assistant de correction/ })
      await panel.getByRole("button", { name: "Chercher des propositions" }).click()
      await expect(page.getByText(/^0 proposition, 3 valeurs introuvables/)).toBeVisible({
        timeout: 30_000,
      })
      await expect(panel).not.toContainText("visites@abbaye-e2e.fr")
    })
  })
})
