import { defineConfig, devices } from "@playwright/test"

// One configuration for every run: the app and the specs both talk to the repo's
// mocks of OpenRouter and of the old site's API, whatever the caller's env holds.
const APP_PORT = Number(process.env.E2E_PORT ?? 3010)
const MOCK_OPENROUTER_PORT = Number(process.env.E2E_MOCK_OPENROUTER_PORT ?? 4011)
const MOCK_LEGACY_PORT = Number(process.env.E2E_MOCK_LEGACY_PORT ?? 4012)

const baseURL = process.env.BASE_URL || `http://127.0.0.1:${APP_PORT}`
const mockOpenRouterURL = `http://127.0.0.1:${MOCK_OPENROUTER_PORT}`
const mockLegacyURL = `http://127.0.0.1:${MOCK_LEGACY_PORT}`

// Set on the config process, so the workers and the servers below inherit them.
// The base URL also lets the sync helper read the seed photos the feed mocks point to.
Object.assign(process.env, {
  BETTER_AUTH_URL: baseURL,
  NEXT_PUBLIC_BASE_URL: baseURL,
  AI_PROVIDER: "openrouter",
  OPENROUTER_API_KEY: "e2e-mock",
  OPENROUTER_BASE_URL: mockOpenRouterURL,
  E2E_MOCK_OPENROUTER: "1",
  LEGACY_API_URL: mockLegacyURL,
  E2E_MOCK_LEGACY_API: "1",
})

// E2E_SERVER=start serves the production build (`pnpm build` first), as in production.
const appCommand =
  process.env.E2E_SERVER === "start"
    ? `pnpm next start -H 127.0.0.1 -p ${APP_PORT}`
    : `pnpm next dev --turbopack -H 127.0.0.1 -p ${APP_PORT}`

const mockServer = (script: string, port: number) => ({
  command: `node e2e/helpers/${script} ${port}`,
  url: `http://127.0.0.1:${port}/health`,
  reuseExistingServer: !process.env.CI,
  timeout: 10_000,
})

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 2,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "html" : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "fr-FR",
    extraHTTPHeaders: {
      "Accept-Language": "fr-FR,fr;q=0.9",
    },
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    // Signs each configured account in once, before any spec runs.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: [
    mockServer("mock-openrouter.mjs", MOCK_OPENROUTER_PORT),
    mockServer("mock-legacy-api.mjs", MOCK_LEGACY_PORT),
    // With BASE_URL the app is managed externally and must be started with the env above.
    ...(process.env.BASE_URL
      ? []
      : [
          {
            command: appCommand,
            url: baseURL,
            // SITE_INDEXING: the specs check the production robots.txt and sitemap.
            env: { SITE_INDEXING: "on" },
            reuseExistingServer: !process.env.CI,
            timeout: 180_000,
          },
        ]),
  ],
})
