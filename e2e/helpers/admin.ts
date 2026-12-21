import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs"
import { dirname } from "node:path"
import { expect, test, type Cookie, type Page } from "@playwright/test"

export type Account = "editor" | "admin" | "localEditor"

/**
 * Local accounts for admin specs, created with
 * `tsx scripts/seed-admin.ts <email> <name> <password> EDITOR|ADMIN`. The local
 * editor is an EDITOR whose departments the specs set themselves. Specs that
 * need an account are skipped when its variables are not set.
 */
export const ACCOUNTS: Record<Account, { prefix: string; session: string }> = {
  editor: { prefix: "E2E_EDITOR", session: "playwright/.auth/editor.json" },
  admin: { prefix: "E2E_ADMIN", session: "playwright/.auth/admin.json" },
  localEditor: { prefix: "E2E_LOCAL_EDITOR", session: "playwright/.auth/local-editor.json" },
}

export const credentialsFor = (account: Account) => {
  const { prefix } = ACCOUNTS[account]
  const email = process.env[`${prefix}_EMAIL`]
  const password = process.env[`${prefix}_PASSWORD`]
  return email && password ? { email, password } : null
}

export const editorCredentials = () => credentialsFor("editor")

export const MISSING_EDITOR =
  "Set E2E_EDITOR_EMAIL and E2E_EDITOR_PASSWORD (see e2e/helpers/admin.ts)"
export const MISSING_ADMIN = "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (see e2e/helpers/admin.ts)"
export const MISSING_LOCAL_EDITOR =
  "Set E2E_LOCAL_EDITOR_EMAIL and E2E_LOCAL_EDITOR_PASSWORD (see e2e/helpers/admin.ts)"

const SIGN_IN_ATTEMPTS = 3

/** Signs in through the form; waits out the sign-in rate limit between attempts. */
export const signIn = async (page: Page, account: Account) => {
  const credentials = credentialsFor(account)
  if (!credentials) throw new Error(`Missing credentials for ${account}`)
  for (let attempt = 1; ; attempt++) {
    await page.goto("/fr/admin/login")
    await page.getByLabel("Adresse email").fill(credentials.email)
    await page.getByLabel("Mot de passe", { exact: true }).fill(credentials.password)
    await page.getByRole("button", { name: "Se connecter" }).click()
    try {
      await expect(page).not.toHaveURL(/\/admin\/login/, { timeout: 15_000 })
      return
    } catch (error) {
      if (attempt === SIGN_IN_ATTEMPTS) throw error
      await page.waitForTimeout(11_000)
    }
  }
}

/** Reads a saved session; null when it is missing or still being written. */
const savedCookies = (file: string) => {
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, "utf8")).cookies as Cookie[]
  } catch {
    return null
  }
}

/**
 * Reuses the session saved by e2e/auth.setup.ts. When it no longer works, the
 * worker signs in again and keeps that session in a file of its own, written
 * whole (temp file then rename), so parallel workers never read a half-written one.
 */
const loginAs = async (page: Page, account: Account) => {
  const { session } = ACCOUNTS[account]
  const workerSession = session.replace(/\.json$/, `-worker-${test.info().parallelIndex}.json`)
  for (const file of [workerSession, session]) {
    const cookies = savedCookies(file)
    if (!cookies) continue
    await page.context().addCookies(cookies)
    await page.goto("/fr/admin")
    if (!new URL(page.url()).pathname.includes("/admin/login")) return
    await page.context().clearCookies()
  }
  await signIn(page, account)
  mkdirSync(dirname(workerSession), { recursive: true })
  const temp = `${workerSession}.${process.pid}.tmp`
  await page.context().storageState({ path: temp })
  renameSync(temp, workerSession)
}

export const loginAsEditor = (page: Page) => loginAs(page, "editor")
export const loginAsAdmin = (page: Page) => loginAs(page, "admin")
export const loginAsLocalEditor = (page: Page) => loginAs(page, "localEditor")

/** count() does not wait: read the event form only once it is past the admin loading boundary. */
const waitForEventForm = (page: Page) =>
  expect(page.getByText(/^(Brouillon|Dépublié|Publié)$/).first()).toBeVisible({ timeout: 15_000 })

/**
 * Seeded events predate the cover alt rule: describe the cover so a published
 * event can be saved again.
 */
export const describeCoverIfMissing = async (page: Page) => {
  await waitForEventForm(page)
  const alt = page.getByLabel("Texte alternatif (FR) *")
  if ((await alt.count()) === 0 || (await alt.inputValue()) !== "") return
  await alt.fill("Monument illuminé de nuit pendant le festival")
}

/** Publishes an event again through the review, so specs leave the seed published. */
export const republishEvent = async (page: Page, editUrl: string) => {
  await page.goto(editUrl)
  await waitForEventForm(page)
  if ((await page.getByText(/^(Brouillon|Dépublié)$/).count()) === 0) return
  await describeCoverIfMissing(page)
  await page.getByRole("button", { name: "Publier", exact: true }).click()
  const wizard = page.getByRole("dialog")
  await expect(wizard.getByRole("button", { name: "Suivant" })).toBeEnabled({ timeout: 30_000 })
  await wizard.getByRole("button", { name: "Confirmation" }).click()
  await wizard.getByRole("button", { name: "Publier maintenant" }).click()
  await expect(page).toHaveURL(/\/admin\/events(\?|$)/, { timeout: 15_000 })
}
