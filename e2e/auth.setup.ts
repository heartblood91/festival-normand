import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { test as setup } from "@playwright/test"
import { ACCOUNTS, credentialsFor, signIn, type Account } from "./helpers/admin"

// Signs each configured account in once, before any spec starts: the workers then
// share the saved sessions instead of racing to /sign-in/email, which production
// builds rate-limit. One after the other, for the same reason.
setup.describe.configure({ mode: "serial" })

for (const account of Object.keys(ACCOUNTS) as Account[]) {
  setup(`sign ${account} in`, async ({ page }) => {
    setup.skip(!credentialsFor(account), `No credentials for ${account}`)
    const file = ACCOUNTS[account].session
    mkdirSync(dirname(file), { recursive: true })
    await signIn(page, account)
    await page.context().storageState({ path: file })
  })
}
