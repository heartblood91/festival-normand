import { test, expect } from "@playwright/test"
import {
  credentialsFor,
  editorCredentials,
  loginAsEditor,
  loginAsLocalEditor,
  MISSING_EDITOR,
  MISSING_LOCAL_EDITOR,
} from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"

type LinkRow = {
  id: string
  edition_year: number
  department: string
  url: string
  order: number
}

const PAGE = "/fr/admin/festival/inscriptions"
const DEPARTMENTS = ["Calvados", "Eure", "Manche", "Orne", "Seine-Maritime"]
const CALVADOS = "https://www.calvados.fr/inscriptions-pierres-en-lumieres-2027"
const EURE = "https://cdt27.tourinsoft.com/questionnaire-web/e2e/form/add.aspx"

const currentLinks = () =>
  query<{ department: string; url: string }>(
    `SELECT department, url FROM registration_links
     WHERE edition_year = (SELECT COALESCE(MAX(year), 2027) FROM editions)
     ORDER BY department`
  )

// Prod started with an empty table: the page must still offer every department.
test.describe("Admin registration links", () => {
  test.describe.configure({ mode: "serial" })
  test.skip(!hasDatabase(), "Needs DATABASE_URL to empty the registration links")

  let saved: LinkRow[] = []

  test.beforeAll(async () => {
    saved = await query<LinkRow>(
      `SELECT id, edition_year, department, url, "order" FROM registration_links`
    )
    await query(`DELETE FROM registration_links`)
  })

  test.afterAll(async () => {
    await query(`DELETE FROM registration_links`)
    for (const row of saved) {
      await query(
        `INSERT INTO registration_links (id, edition_year, department, url, "order", updated_at)
         VALUES ($1, $2, $3, $4, $5, now())`,
        [row.id, row.edition_year, row.department, row.url, row.order]
      )
    }
  })

  test("an empty table lists the five departments and saving twice creates them once", async ({
    page,
  }) => {
    test.skip(!editorCredentials(), MISSING_EDITOR)
    await loginAsEditor(page)
    // The old address still leads to the page.
    await page.goto("/fr/admin/inscription")
    await expect(page).toHaveURL(new RegExp(`${PAGE}$`))
    await expect(
      page.getByRole("heading", { level: 1, name: "Paramètres du festival" })
    ).toBeVisible()

    for (const name of DEPARTMENTS) {
      await expect(page.getByLabel(name, { exact: true })).toHaveValue("")
    }
    await expect(page.getByRole("button", { name: "Enregistrer" })).toHaveCount(1)
    // Typed before hydration, the values would be reset and the form posted natively.
    await page.waitForLoadState("networkidle")

    await page.getByLabel("Calvados", { exact: true }).fill(CALVADOS)
    await page.getByLabel("Eure", { exact: true }).fill(EURE)
    await page.getByRole("button", { name: "Enregistrer" }).click()
    await expect(page.getByText("Liens d'inscription mis à jour.")).toBeVisible()
    // Saved again (the toast now covers the button): still one row per department.
    await page.getByLabel("Eure", { exact: true }).press("Enter")
    await expect(page.getByText("Liens d'inscription mis à jour.")).toHaveCount(2)

    await expect.poll(currentLinks).toEqual([
      { department: "CALVADOS", url: CALVADOS },
      { department: "EURE", url: EURE },
      { department: "MANCHE", url: "" },
      { department: "ORNE", url: "" },
      { department: "SEINE_MARITIME", url: "" },
    ])
    await page.reload()
    await expect(page.getByLabel("Calvados", { exact: true })).toHaveValue(CALVADOS)
    await expect(page.getByLabel("Eure", { exact: true })).toHaveValue(EURE)
  })

  test("a local editor sees and saves only their department", async ({ page }) => {
    const credentials = credentialsFor("localEditor")
    test.skip(!credentials, MISSING_LOCAL_EDITOR)
    const email = credentials?.email ?? ""
    const [before] = await query<{ departments: string }>(
      `SELECT departments::text FROM auth_users WHERE email = $1`,
      [email]
    )
    await query(`UPDATE auth_users SET departments = '{ORNE}' WHERE email = $1`, [email])
    try {
      await query(`DELETE FROM registration_links`)
      await loginAsLocalEditor(page)
      await page.goto(PAGE)
      await page.waitForLoadState("networkidle")
      await expect(page.getByLabel("Orne", { exact: true })).toHaveValue("")
      for (const name of DEPARTMENTS.filter((name) => name !== "Orne")) {
        await expect(page.getByLabel(name, { exact: true })).toHaveCount(0)
      }

      const orne = "https://cdt61.tourinsoft.com/questionnaire-web/e2e/form/add.aspx"
      await page.getByLabel("Orne", { exact: true }).fill(orne)
      await page.getByRole("button", { name: "Enregistrer" }).click()
      await expect(page.getByText("Liens d'inscription mis à jour.")).toBeVisible()
      await expect.poll(currentLinks).toEqual([{ department: "ORNE", url: orne }])
    } finally {
      await query(`UPDATE auth_users SET departments = $2::"Department"[] WHERE email = $1`, [
        email,
        before?.departments ?? "{}",
      ])
    }
  })
})
