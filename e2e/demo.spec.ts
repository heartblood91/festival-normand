import { expect, test } from "@playwright/test"

// The E2E server runs like production (SITE_INDEXING=on): the demo must not exist there.
for (const path of ["/fr/demo", "/fr/demo/avis", "/fr/demo/pendant", "/fr/demo/apres"]) {
  test(`${path} does not exist on the real site`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(404)
  })
}
