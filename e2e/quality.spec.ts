import { test, expect, type Page } from "@playwright/test"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"
import { createEvent, deleteEvents } from "./helpers/event-fixture"

const CITY_MESSAGE = "Nom de commune mal écrit : « CAEN » au lieu de « Caen »."
const EMAIL_MESSAGE = "L'adresse e-mail « contact@exemple » n'est pas valide."
const TIME_MESSAGE = "L'heure de début n'est pas renseignée."

const issueItem = (page: Page, title: string) =>
  page.getByRole("list", { name: "Signalements" }).getByRole("listitem").filter({ hasText: title })

test.describe("Content quality checks", () => {
  // One event goes through the scan, the overview and its edit page in order.
  test.describe.configure({ mode: "serial" })
  test.skip(!editorCredentials(), MISSING_EDITOR)
  test.skip(!hasDatabase(), "Needs DATABASE_URL to insert an event with errors")

  let event: { id: string; title: string }

  test.beforeAll(async () => {
    const { id } = await createEvent({ startInDays: 30 })
    await query("UPDATE events SET city = 'CAEN', email = 'contact@exemple' WHERE id = $1", [id])
    const [{ title_fr }] = await query<{ title_fr: string }>(
      "SELECT title_fr FROM events WHERE id = $1",
      [id]
    )
    event = { id, title: title_fr }
  })

  test.afterAll(async () => {
    await deleteEvents([event.id])
  })

  test.beforeEach(async ({ page }) => {
    await loginAsEditor(page)
  })

  test("a full re-check lists the event's issues on /admin/qualite", async ({ page }) => {
    // The fixture was written in SQL, so only a scan can see it.
    test.setTimeout(120_000)
    await page.goto("/fr/admin/qualite")
    await expect(page.getByRole("heading", { level: 1, name: "Qualité des fiches" })).toBeVisible()
    // A click before hydration is lost under the load of a full run.
    await page.waitForLoadState("networkidle")
    await page.getByRole("button", { name: "Relancer l'analyse" }).click()
    await expect(
      page.getByText(/^Analyse terminée : \d+ signalements sur \d+ événements\.$/)
    ).toBeVisible({
      timeout: 90_000,
    })

    // The page opens on errors; an invalid e-mail is a point to check.
    const severity = page.getByRole("navigation", { name: "Gravité" })
    await expect(severity.getByRole("link", { name: /^Erreur/ })).toHaveAttribute(
      "aria-current",
      "page"
    )
    await severity.getByRole("link", { name: /^À vérifier/ }).click()
    await expect(page).toHaveURL(/gravite=a-verifier$/)
    // Choosing a rule filters at once, without a submit button.
    await page.getByLabel("Règle").selectOption("EMAIL_INVALID")
    await expect(page).toHaveURL(/\/admin\/qualite\?gravite=a-verifier&regle=EMAIL_INVALID$/)
    const item = issueItem(page, event.title)
    await expect(item).toContainText(EMAIL_MESSAGE)
    await expect(item.getByRole("link", { name: event.title })).toHaveAttribute(
      "href",
      `/fr/admin/events/${event.id}/edit#email`
    )
  })

  test("issues are dismissed with a reason and restored in bulk", async ({ page }) => {
    await page.goto("/fr/admin/qualite?regle=EMAIL_INVALID")
    const item = issueItem(page, event.title)
    await item.getByRole("checkbox").check()
    await page.getByRole("button", { name: "Ce n'est pas un problème (1)" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByLabel("Raison (facultatif)").fill("Adresse interne, vérifiée")
    await dialog.getByRole("button", { name: "Confirmer" }).click()
    await expect(dialog).toHaveCount(0)
    await expect(item).toHaveCount(0)

    await page.goto("/fr/admin/qualite?regle=EMAIL_INVALID&etat=ignores")
    await expect(item).toContainText("— Adresse interne, vérifiée")
    await item.getByRole("checkbox").check()
    await page.getByRole("button", { name: "Rétablir (1)" }).click()
    await expect(item).toHaveCount(0)

    await page.goto("/fr/admin/qualite?regle=EMAIL_INVALID")
    await expect(item).toContainText(EMAIL_MESSAGE)
  })

  test("the edit page panel fixes the town only once the event is saved", async ({ page }) => {
    await page.goto(`/fr/admin/events/${event.id}/edit#city`)
    const panel = page.getByRole("region", { name: "Qualité de la fiche" })
    await expect(panel).toContainText(CITY_MESSAGE)
    await expect(panel).toContainText(EMAIL_MESSAGE)
    // The hash from /admin/qualite puts the caret in the field to fix.
    await expect(page.locator("#city")).toBeFocused()

    await panel.getByRole("button", { name: `Corriger : ${CITY_MESSAGE}` }).click()
    await expect(page.locator("#city")).toHaveValue("Caen")
    await expect(panel.getByRole("status")).toContainText("enregistrez la fiche")
    const [before] = await query<{ city: string }>("SELECT city FROM events WHERE id = $1", [
      event.id,
    ])
    expect(before.city).toBe("CAEN")

    // The form refuses to save an invalid e-mail: the editor fixes it by hand.
    await page.getByLabel("Email de contact").fill("contact@exemple.fr")
    await page.getByRole("button", { name: "Mettre à jour" }).first().click()
    await expect(page).toHaveURL(/\/admin\/events(\?|$)/, { timeout: 15_000 })
    await page.goto(`/fr/admin/events/${event.id}/edit`)
    await expect(panel).toContainText(TIME_MESSAGE)
    await expect(panel).not.toContainText(CITY_MESSAGE)
    await expect(panel).not.toContainText(EMAIL_MESSAGE)
  })

  test("the edit page panel dismisses an issue and restores it", async ({ page }) => {
    await page.goto(`/fr/admin/events/${event.id}/edit`)
    const panel = page.getByRole("region", { name: "Qualité de la fiche" })
    await panel.getByRole("button", { name: `Ce n'est pas un problème : ${TIME_MESSAGE}` }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Confirmer" }).click()
    await expect(panel.getByRole("listitem").filter({ hasText: TIME_MESSAGE })).toHaveCount(0)

    await panel.getByText("1 signalement ignoré").click()
    await panel.getByRole("button", { name: `Rétablir : ${TIME_MESSAGE}` }).click()
    await expect(panel.getByText("1 signalement ignoré")).toHaveCount(0)
    await expect(
      panel.getByRole("button", { name: `Ce n'est pas un problème : ${TIME_MESSAGE}` })
    ).toBeVisible()
  })
})
