import { test, expect } from "@playwright/test"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"

type LinkRow = { department: string; url: string; order: number }

test.describe("Admin registration links", () => {
  test.skip(!editorCredentials(), MISSING_EDITOR)
  test.skip(!hasDatabase(), "Needs DATABASE_URL to remove a department row")

  let eure: LinkRow | undefined

  test.beforeAll(async () => {
    ;[eure] = await query<LinkRow>(
      `SELECT department, url, "order" FROM registration_links WHERE department = 'EURE'`
    )
    await query(`DELETE FROM registration_links WHERE department = 'EURE'`)
  })

  test.afterAll(async () => {
    await query(`DELETE FROM registration_links WHERE department = 'EURE'`)
    if (eure) {
      await query(
        `INSERT INTO registration_links (id, department, url, "order", updated_at)
         VALUES ('e2e-eure', 'EURE', $1, $2, now())`,
        [eure.url, eure.order]
      )
    }
  })

  test("lists the five departments and creates a missing one on save", async ({ page }) => {
    await loginAsEditor(page)
    await page.goto("/fr/admin/inscription")

    for (const name of ["Calvados", "Eure", "Manche", "Orne", "Seine-Maritime"]) {
      await expect(page.getByLabel(name, { exact: true })).toBeVisible()
    }
    const field = page.getByLabel("Eure", { exact: true })
    await expect(field).toHaveValue("")

    const url = "https://cdt27.tourinsoft.com/questionnaire-web/e2e/form/add.aspx"
    await field.fill(url)
    await page.getByRole("button", { name: "Enregistrer" }).first().click()
    await expect(page.getByText("Liens d'inscription mis à jour.")).toBeVisible()

    await expect
      .poll(async () =>
        (
          await query<{ url: string }>(
            `SELECT url FROM registration_links WHERE department = 'EURE'`
          )
        ).map((row) => row.url)
      )
      .toEqual([url])
    await page.reload()
    await expect(page.getByLabel("Eure", { exact: true })).toHaveValue(url)
  })
})
