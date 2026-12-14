import { test, expect, type Page } from "@playwright/test"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"
import { createEvent, deleteEvents } from "./helpers/event-fixture"
import { MOCK_FALC } from "./helpers/mock-answers.mjs"

// Seeded events (prisma/seed.ts): the first has an easy-to-read version, the second none.
const WITH_FALC = "illumination-abbaye-aux-hommes"
const WITHOUT_FALC = "visite-nocturne-chateau-falaise"
const ORIGINAL_TEXT = "Découvrez l'Abbaye aux Hommes de Caen"
const FALC_TEXT = "Vous pouvez marcher dans les jardins et dans le cloître."
const MISSING_NOTE = "Cet événement n'a pas encore de version facile à lire."

// The FALC editor's toolbar appears once the editor is created in the browser: the
// form is hydrated and its buttons react.
const openEditForm = async (page: Page, id: string) => {
  await page.goto(`/fr/admin/events/${id}/edit`)
  await expect(
    page.getByRole("toolbar", { name: "Barre d'outils de la version facile à lire" })
  ).toBeVisible({ timeout: 30_000 })
}

// What the accessibility panel does when a visitor picks the easy-to-read mode.
const readEasy = (page: Page) =>
  page.evaluate(() => document.documentElement.setAttribute("data-reading", "falc"))

test.describe("Easy-to-read (FALC) event text", () => {
  test("shows the original text by default and the FALC text in easy-to-read mode", async ({
    page,
  }) => {
    await page.goto(`/fr/evenement/${WITH_FALC}`)
    const falc = page.locator("[data-falc-text]")
    const original = page.locator("[data-falc-replaced]")

    await expect(original).toContainText(ORIGINAL_TEXT)
    await expect(original).toBeVisible()
    await expect(falc).toBeHidden()

    await readEasy(page)
    await expect(falc).toBeVisible()
    await expect(falc).toHaveAttribute("lang", "fr")
    await expect(falc.getByText("Texte facile à lire", { exact: true })).toBeVisible()
    await expect(falc).toContainText(FALC_TEXT)
    await expect(falc.getByRole("listitem").first()).toContainText("Quand :")
    await expect(original).toBeHidden()
  })

  test("says when an event has no easy-to-read version and keeps the original", async ({
    page,
  }) => {
    await page.goto(`/fr/evenement/${WITHOUT_FALC}`)
    const note = page.locator("[data-falc-missing]")
    await expect(note).toBeHidden()
    await expect(page.locator("[data-falc-text]")).toHaveCount(0)

    await readEasy(page)
    await expect(note).toBeVisible()
    await expect(note).toContainText(MISSING_NOTE)
    await expect(page.getByText("Visitez le château natal de Guillaume")).toBeVisible()
  })

  test("renders nothing FALC-related in English", async ({ page }) => {
    await page.goto(`/en/evenement/${WITH_FALC}`)
    await readEasy(page)
    await expect(page.getByText("Discover the Abbaye aux Hommes in Caen")).toBeVisible()
    await expect(
      page.locator("[data-falc-text], [data-falc-missing], [data-falc-replaced]")
    ).toHaveCount(0)
  })
})

test.describe("Admin: easy-to-read (FALC) version", () => {
  test.skip(!editorCredentials(), MISSING_EDITOR)
  test.skip(!hasDatabase(), "Needs DATABASE_URL to write fixtures")

  const created: string[] = []
  const falcRow = async (id: string) => {
    const [row] = await query<{ falc: string | null; hash: string | null }>(
      "SELECT description_falc AS falc, description_falc_source_hash AS hash FROM events WHERE id = $1",
      [id]
    )
    return row
  }

  test.afterAll(async () => {
    await deleteEvents(created)
  })

  test.beforeEach(async ({ page }) => {
    await loginAsEditor(page)
  })

  test("the AI proposes a version the editor saves with the event", async ({ page }) => {
    const event = await createEvent({ startInDays: 60 })
    created.push(event.id)

    await openEditForm(page, event.id)
    await page.getByRole("button", { name: "Générer avec l'IA" }).click()
    const editor = page.getByTestId("falc-editor")
    await expect(editor).toContainText(MOCK_FALC.sentence)
    // Not saved until the editor saves the event.
    expect((await falcRow(event.id)).falc).toBeNull()

    await page.getByRole("button", { name: "Mettre à jour" }).first().click()
    await expect.poll(async () => (await falcRow(event.id)).falc).toContain(MOCK_FALC.sentence)
    const { falc, hash } = await falcRow(event.id)
    expect(falc).not.toMatch(/<(?!\/?(p|ul|li|strong)>)/)
    expect(hash).toMatch(/^[0-9a-f]{32}$/)

    await page.goto(event.url)
    await readEasy(page)
    await expect(page.locator("[data-falc-text]")).toContainText(MOCK_FALC.sentence)
  })

  test("flags a version written from an older description until the editor keeps it", async ({
    page,
  }) => {
    const event = await createEvent({ startInDays: 61 })
    created.push(event.id)
    await query(
      "UPDATE events SET description_falc = $2, description_falc_source_hash = 'older' WHERE id = $1",
      [event.id, MOCK_FALC.html]
    )

    await openEditForm(page, event.id)
    const warning = page.getByText(
      "La description en français a changé depuis cette version facile à lire."
    )
    await expect(warning).toBeVisible()
    await page.getByRole("button", { name: "Garder cette version" }).click()
    await expect(warning).toBeHidden()

    await page.getByRole("button", { name: "Mettre à jour" }).first().click()
    await expect.poll(async () => (await falcRow(event.id)).hash).toMatch(/^[0-9a-f]{32}$/)
  })
})
