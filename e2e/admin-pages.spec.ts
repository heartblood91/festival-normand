import { test, expect } from "@playwright/test"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"

test.describe("Admin Pages CRUD", () => {
  test("redirects unauthenticated user to login from pages list", async ({ page }) => {
    await page.goto("/admin/pages")
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("redirects unauthenticated user from new page route", async ({ page }) => {
    await page.goto("/admin/pages/new")
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("redirects unauthenticated user from edit page route", async ({ page }) => {
    await page.goto("/admin/pages/some-id/edit")
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("callback URL preserves target for pages routes", async ({ page }) => {
    await page.goto("/admin/pages")
    await expect(page).toHaveURL(/\/admin\/login/)
    const url = page.url()
    expect(url).toContain("callbackUrl")
    expect(url).toContain("pages")
  })

  test("login page has no public navigation", async ({ page }) => {
    await page.goto("/admin/pages")
    await expect(page).toHaveURL(/\/admin\/login/)
    await expect(page.locator("nav[aria-label='Navigation principale']")).not.toBeVisible()
  })
})

test.describe("Admin page editor round trip", () => {
  test.skip(!editorCredentials() || !hasDatabase(), MISSING_EDITOR)

  const id = `e2e-round-trip-${Date.now()}`
  const LINK = "https://exemple.sharepoint.com/:f:/g/personal/prenom_nom_fondation_org/Ab?e=x"
  // Stored as a form post stores it: CRLF line endings.
  const CONTENT = [
    "### Outils",
    `Les guides [sont à votre disposition](${LINK}).`,
    "Un deuxième paragraphe pour Arts & Métiers.",
    "[Les outils](https://exemple.fr/a?id=%2Fnormandie%5Ffondation&ga=1)",
  ].join("\r\n\r\n")

  test.beforeAll(async () => {
    // Its title sorts last, so specs that open the first page of the list never meet it.
    await query(
      `INSERT INTO pages (id, title_fr, slug, content_fr, content_en, updated_at)
       VALUES ($1, 'Zz aller-retour e2e', $1, $2, $2, now())`,
      [id, CONTENT]
    )
  })

  test.afterAll(async () => {
    await query("DELETE FROM pages WHERE id = $1", [id])
  })

  test("saving a page twice keeps its paragraphs and link addresses", async ({ page }) => {
    await loginAsEditor(page)
    for (let save = 0; save < 2; save++) {
      await page.goto(`/fr/admin/pages/${id}/edit`)
      const editor = page.locator(".ProseMirror").first()
      await expect(editor.locator("p")).toHaveCount(3)
      await expect(editor.locator(`a[href="${LINK}"]`)).toHaveCount(1)
      await page.getByRole("button", { name: "Mettre à jour" }).first().click()
      await expect(page).toHaveURL(/\/admin\/pages\/?$/, { timeout: 15_000 })
    }
    const [row] = await query<{ content_fr: string; content_en: string }>(
      "SELECT content_fr, content_en FROM pages WHERE id = $1",
      [id]
    )
    const expected = CONTENT.replace(/\r\n/g, "\n")
    expect(row.content_fr.replace(/\r\n/g, "\n")).toBe(expected)
    expect(row.content_en.replace(/\r\n/g, "\n")).toBe(expected)
  })
})
