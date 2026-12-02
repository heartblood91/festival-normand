import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { chromium, type FullConfig } from "@playwright/test"
import { ACCOUNTS, credentialsFor, signIn, type Account } from "./helpers/admin"

/**
 * Signs each configured account in once, before any worker starts: parallel
 * workers then share the saved sessions instead of racing to /sign-in/email,
 * which production builds rate-limit.
 */
const globalSetup = async (config: FullConfig) => {
  const { baseURL } = config.projects[0].use
  const browser = await chromium.launch()
  try {
    for (const account of Object.keys(ACCOUNTS) as Account[]) {
      if (!credentialsFor(account)) continue
      const page = await browser.newPage({ baseURL, locale: "fr-FR" })
      const file = ACCOUNTS[account].session
      mkdirSync(dirname(file), { recursive: true })
      await signIn(page, account)
      await page.context().storageState({ path: file })
      await page.close()
    }
  } finally {
    await browser.close()
  }
}

export default globalSetup
