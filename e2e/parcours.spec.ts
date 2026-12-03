import { test, expect, type Page } from "@playwright/test"
import { pressUntilOn } from "./helpers/press"

const FALAISE = {
  slug: "visite-nocturne-chateau-falaise",
  title: "Visite nocturne du Château de Falaise",
}
const CAEN = {
  slug: "illumination-abbaye-aux-hommes",
  title: "Illumination de l'Abbaye aux Hommes",
}
// Both fixtures take place on this Paris day.
const FIXTURE_DAY = "2027-05-21"
const STOPS_KEY = "pel:travel-book"
const DAYS_KEY = "pel:travel-book-days"

const parcoursLink = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: /^Mon parcours/ })

const addButton = (page: Page) =>
  page.getByRole("button", { name: /^(Ajouter à mon parcours|Dans mon parcours)$/ })

const addFromEventPage = async (page: Page, slug: string) => {
  await page.goto(`/fr/evenement/${slug}`)
  // The visible label switches to "Dans mon parcours" once pressed.
  await pressUntilOn(addButton(page))
}

const fakeIds = (count: number, prefix: string) =>
  Array.from({ length: count }, (_, index) => `${prefix}-${index}`)

const seedStorage = async (page: Page, ids: string[], days: Record<string, string>) => {
  await page.evaluate(
    ([stopsKey, daysKey, stops, stopDays]) => {
      window.localStorage.setItem(stopsKey as string, JSON.stringify(stops))
      window.localStorage.setItem(daysKey as string, JSON.stringify(stopDays))
    },
    [STOPS_KEY, DAYS_KEY, ids, days] as const
  )
}

const readStops = (page: Page) =>
  page.evaluate((key) => window.localStorage.getItem(key), STOPS_KEY)

test.describe("Mon parcours", () => {
  test("an empty parcours points to the programme", async ({ page }) => {
    await page.goto("/fr/parcours")
    await expect(page.getByRole("heading", { level: 1, name: "Mon parcours" })).toBeVisible()
    await expect(page.getByText("Votre parcours est vide.")).toBeVisible()
    await expect(page.getByRole("link", { name: "Parcourir le programme" })).toHaveAttribute(
      "href",
      "/fr/evenements"
    )
  })

  test("a visitor keeps stops without an account, in date order, and removes one", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await addFromEventPage(page, FALAISE.slug)
    await expect(page.getByRole("button", { name: "Dans mon parcours" })).toBeVisible()
    await expect(parcoursLink(page)).toHaveAccessibleName("Mon parcours, 1 étape")

    await page.goto("/fr/evenements?edition=all&search=Caen")
    await pressUntilOn(
      page.getByRole("button", { name: `Ajouter « ${CAEN.title} » à mon parcours` })
    )
    await expect(parcoursLink(page)).toHaveAccessibleName("Mon parcours, 2 étapes")

    // Survives a navigation: the selection lives in localStorage.
    await parcoursLink(page).click()
    await expect(page).toHaveURL(/\/fr\/parcours$/)
    await expect(page.getByText("2 étapes · 1 jour", { exact: true })).toBeVisible()
    await expect(page.getByRole("heading", { level: 2, name: /vendredi 21 mai/i })).toBeVisible()
    // Same day: ordered by time, Caen (20:00) before Falaise (21:00).
    await expect(
      page.getByRole("main").getByRole("link", { name: /^Étape \d : (Illumination|Visite)/ })
    ).toHaveText([`Étape 1 : ${CAEN.title}`, `Étape 2 : ${FALAISE.title}`])

    await page.getByRole("button", { name: `Retirer « ${CAEN.title} » de mon parcours` }).click()
    await expect(page.getByRole("link", { name: CAEN.title })).toHaveCount(0)
    await expect(
      page.getByRole("status").filter({ hasText: "Retiré de votre parcours." })
    ).toHaveCount(1)
    // Focus moves to the next stop's remove button rather than the page body.
    await expect(
      page.getByRole("button", { name: `Retirer « ${FALAISE.title} » de mon parcours` })
    ).toBeFocused()

    await page.reload()
    await expect(page.getByRole("link", { name: FALAISE.title })).toBeVisible()
    await expect(page.getByRole("link", { name: CAEN.title })).toHaveCount(0)

    await page.evaluate(() => {
      ;(window as unknown as { printed: boolean }).printed = false
      window.print = () => {
        ;(window as unknown as { printed: boolean }).printed = true
      }
    })
    await page.getByRole("button", { name: "Imprimer" }).click()
    expect(await page.evaluate(() => (window as unknown as { printed: boolean }).printed)).toBe(
      true
    )
  })

  test("the home page recalls the stops a visitor kept", async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto("/fr")
    await expect(page.getByTestId("home-travel-book")).toHaveCount(0)

    await addFromEventPage(page, FALAISE.slug)
    await page.goto("/fr")
    const block = page.getByTestId("home-travel-book")
    await expect(block.getByRole("link", { name: FALAISE.title })).toBeVisible()
    await expect(block.getByRole("link", { name: "Ouvrir mon parcours" })).toHaveAttribute(
      "href",
      "/fr/parcours"
    )
  })

  test("a shared link round-trips: read-only view, then import into another browser", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000)
    await addFromEventPage(page, FALAISE.slug)
    await addFromEventPage(page, CAEN.slug)

    await page.goto("/fr/parcours")
    await page.getByRole("button", { name: "Partager mon parcours" }).click()
    const link = page.getByRole("textbox", { name: "Lien de partage" })
    await expect(link).toHaveValue(/\/fr\/parcours\?etapes=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
    const url = new URL(await link.inputValue())
    await expect(page.getByRole("link", { name: "Envoyer par e-mail" })).toHaveAttribute(
      "href",
      new RegExp(
        `^mailto:\\?subject=.+&body=.+${encodeURIComponent(url.href).replace(/\./g, "\\.")}`
      )
    )

    const visitor = await browser.newContext()
    const other = await visitor.newPage()
    try {
      await other.goto(url.pathname + url.search)
      await expect(other.getByRole("heading", { level: 1, name: "Parcours partagé" })).toBeVisible()
      await expect(other.getByRole("link", { name: FALAISE.title })).toBeVisible()
      await expect(other.getByRole("link", { name: CAEN.title })).toBeVisible()
      await expect(other.getByRole("button", { name: /^Retirer/ })).toHaveCount(0)
      await expect(parcoursLink(other)).toHaveAccessibleName("Mon parcours")

      const importButton = other.getByRole("button", { name: "Ajouter ces étapes à mon parcours" })
      await expect(async () => {
        await importButton.click()
        await expect(parcoursLink(other)).toHaveAccessibleName("Mon parcours, 2 étapes", {
          timeout: 2_000,
        })
      }).toPass({ timeout: 30_000 })
      await expect(other.getByText("2 étapes ajoutées à votre parcours.")).toBeVisible()

      await importButton.click()
      await expect(
        other.getByText("Toutes ces étapes sont déjà dans votre parcours.")
      ).toBeVisible()
    } finally {
      await visitor.close()
    }
  })

  test("a shared link ignores unknown ids and rejects a malformed one", async ({ page }) => {
    await addFromEventPage(page, FALAISE.slug)
    const falaiseId = JSON.parse((await readStops(page)) ?? "[]")[0] as string

    await page.goto(`/fr/parcours?etapes=does-not-exist.${falaiseId}`)
    await expect(page.getByRole("link", { name: FALAISE.title })).toBeVisible()
    await expect(page.getByText("1 étape de ce lien n'est plus en ligne.")).toBeVisible()

    await page.goto("/fr/parcours?etapes=$$$")
    await expect(page.getByText("Ce lien de parcours n'est pas valide.")).toBeVisible()
    await expect(page.getByRole("button", { name: /^Ajouter ces étapes/ })).toHaveCount(0)
  })

  test("a full parcours refuses a new stop politely and keeps the storage", async ({ page }) => {
    await page.goto(`/fr/evenement/${FALAISE.slug}`)
    const ids = fakeIds(50, "full")
    await seedStorage(page, ids, {})
    await page.reload()

    const button = addButton(page)
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await expect(button).toHaveAccessibleDescription("Parcours plein (50 étapes)")
    await button.click({ force: true })
    await expect(
      page.getByText(
        "Votre parcours est plein (50 étapes). Retirez-en une pour en ajouter une autre."
      )
    ).toBeVisible()
    expect(JSON.parse((await readStops(page)) ?? "[]")).toEqual(ids)
  })

  test("a day already holding ten stops refuses an eleventh", async ({ page }) => {
    await page.goto(`/fr/evenement/${FALAISE.slug}`)
    const ids = fakeIds(10, "day")
    await seedStorage(page, ids, Object.fromEntries(ids.map((id) => [id, FIXTURE_DAY])))
    await page.reload()

    const button = addButton(page)
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await button.click({ force: true })
    await expect(
      page.getByText("Vous avez déjà 10 étapes ce jour-là. Retirez-en une pour ajouter celle-ci.")
    ).toBeVisible()
    expect(JSON.parse((await readStops(page)) ?? "[]")).toEqual(ids)
  })

  test("the old travel book URLs are gone", async ({ page }) => {
    expect((await page.goto("/fr/carnet"))?.status()).toBe(404)
    expect((await page.goto("/fr/carnet/3f0c2b1e-8d4a-4c6f-9b2e-1a2b3c4d5e6f"))?.status()).toBe(404)
  })
})
