import { test, expect, type Page, type Route } from "@playwright/test"
import { pressUntilOn } from "./helpers/press"
import { hasDatabase, query } from "./helpers/db"

const STOPS_KEY = "pel:travel-book"
const DAYS_KEY = "pel:travel-book-days"
const TRIP_KEY = "pel:travel-book-trip"
const FALAISE = {
  slug: "visite-nocturne-chateau-falaise",
  title: "Visite nocturne du Château de Falaise",
}
// Open from Friday 21 to Sunday 23 May in the seed.
const CAEN = {
  slug: "illumination-abbaye-aux-hommes",
  title: "Illumination de l'Abbaye aux Hommes",
}
const NOT_PERSISTED = /Votre navigateur ne permet pas de garder le parcours/

const addButton = (page: Page) =>
  page.getByRole("button", { name: /^(Ajouter à mon parcours|Dans mon parcours)$/ })

const parcoursLink = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: /^Mon parcours/ })

const idsOf = async (...slugs: string[]) => {
  const rows = await query<{ id: string; slug: string }>(
    "SELECT id, slug FROM events WHERE slug = ANY($1)",
    [slugs]
  )
  expect(rows).toHaveLength(slugs.length)
  return Object.fromEntries(rows.map((row) => [row.slug, row.id]))
}

const seedStorage = async (page: Page, ids: string[], days: Record<string, string> = {}) => {
  await page.evaluate(
    ([stopsKey, daysKey, stops, stopDays]) => {
      window.localStorage.setItem(stopsKey as string, JSON.stringify(stops))
      window.localStorage.setItem(daysKey as string, JSON.stringify(stopDays))
    },
    [STOPS_KEY, DAYS_KEY, ids, days] as const
  )
}

test.describe("Parcours when the browser or the network fails", () => {
  test.use({ viewport: { width: 1366, height: 900 } })
  // The setup questions are answered: these tests are about the list.
  test.beforeEach(({ page }) =>
    page.addInitScript(
      ([key, value]) => {
        try {
          if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value)
        } catch {
          // Blocked storage: the setup shows, as it would for the visitor.
        }
      },
      [TRIP_KEY, JSON.stringify({ returnToStart: false, navApp: "google" })] as const
    )
  )

  test("blocked site data keeps every page usable and says the parcours is not kept", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    // Chrome with site data blocked: reading window.localStorage itself throws.
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get: () => {
          throw new DOMException("The operation is insecure.", "SecurityError")
        },
      })
    })
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))

    for (const path of ["/fr", "/fr/evenements", "/fr/parcours", "/en"]) {
      await page.goto(path)
      await expect(page.getByRole("main")).toBeVisible()
      await expect(page.getByText(/incident technique/i)).toHaveCount(0)
    }

    await page.goto(`/fr/evenement/${FALAISE.slug}`)
    await pressUntilOn(addButton(page))
    await expect(page.getByRole("status").filter({ hasText: NOT_PERSISTED })).toHaveCount(1)
    // The parcours still works for this visit, across client-side navigations.
    await expect(parcoursLink(page)).toHaveAccessibleName("Mon parcours, 1 étape")
    await parcoursLink(page).click()
    await expect(page).toHaveURL(/\/fr\/parcours$/)
    // The setup answers cannot be stored either: they hold for this visit.
    await page.getByRole("button", { name: "Voir mon parcours" }).click()
    await expect(page.getByRole("link", { name: `Étape 1 : ${FALAISE.title}` })).toBeVisible()

    // The accessibility panel still applies a choice to the page.
    await page
      .locator("[data-header-utility]")
      .getByRole("button", { name: "Accessibilité" })
      .click()
    await page
      .getByRole("dialog", { name: "Accessibilité" })
      .getByRole("radio", { name: "150 %" })
      .check()
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "150")
    expect(errors).toEqual([])
  })

  test("a full storage never confirms a stop that was not kept", async ({ page }) => {
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key.startsWith("pel:travel-book")) {
          throw new DOMException("The quota has been exceeded.", "QuotaExceededError")
        }
        return setItem.call(this, key, value)
      }
    })
    await page.goto(`/fr/evenement/${FALAISE.slug}`)
    await pressUntilOn(addButton(page))
    const status = page.getByRole("status").filter({ hasText: "Ajouté à votre parcours" })
    await expect(status).toContainText(NOT_PERSISTED)
    // Button, badge and message agree.
    await expect(page.getByRole("button", { name: "Dans mon parcours" })).toBeVisible()
    await expect(parcoursLink(page)).toHaveAccessibleName("Mon parcours, 1 étape")
  })

  test("a network failure keeps the stops and offers to try again", async ({ page }) => {
    test.skip(!hasDatabase(), "needs the seeded database")
    const ids = await idsOf(FALAISE.slug)
    await page.goto("/fr/parcours")
    await seedStorage(page, [ids[FALAISE.slug]])
    // The parcours loads through a server action: a POST on the page URL.
    const offline = (route: Route) =>
      route.request().method() === "POST" ? route.abort("internetdisconnected") : route.fallback()
    await page.route("**/fr/parcours", offline)
    await page.reload()

    const alert = page
      .getByRole("alert")
      .filter({ hasText: "Impossible de charger votre parcours" })
    await expect(alert).toContainText("1 étape enregistrée, rien n'est perdu")
    expect(await page.evaluate((key) => localStorage.getItem(key), STOPS_KEY)).toContain(
      ids[FALAISE.slug]
    )

    await page.unroute("**/fr/parcours", offline)
    await page.getByRole("button", { name: "Réessayer" }).click()
    await expect(page.getByRole("link", { name: `Étape 1 : ${FALAISE.title}` })).toBeVisible()
  })

  test("stops that went offline can be removed after a valid answer", async ({ page }) => {
    test.skip(!hasDatabase(), "needs the seeded database")
    const ids = await idsOf(FALAISE.slug)
    await page.goto("/fr/parcours")
    await seedStorage(page, [ids[FALAISE.slug], "ghost-stop-1", "ghost-stop-2"])
    await page.reload()

    await expect(page.getByText("2 étapes de votre parcours ne sont plus en ligne.")).toBeVisible()
    await page.getByRole("button", { name: "Retirer les 2 étapes indisponibles" }).click()
    await expect(
      page.getByRole("status").filter({ hasText: "Les 2 étapes indisponibles ont été retirées." })
    ).toHaveCount(1)
    await expect(parcoursLink(page)).toHaveAccessibleName("Mon parcours, 1 étape")
    const stored = await page.evaluate((key) => localStorage.getItem(key), STOPS_KEY)
    expect(JSON.parse(stored ?? "[]")).toEqual([ids[FALAISE.slug]])
  })

  test("an event open several nights goes on the day the visitor picks", async ({ page }) => {
    test.skip(!hasDatabase(), "needs the seeded database")
    const ids = await idsOf(FALAISE.slug, CAEN.slug)
    await page.goto("/fr/parcours")
    await seedStorage(page, [ids[FALAISE.slug], ids[CAEN.slug]], {
      [ids[FALAISE.slug]]: "2027-05-21",
      [ids[CAEN.slug]]: "2027-05-21",
    })
    await page.reload()

    const friday = page.getByRole("region", { name: /vendredi 21 mai/i })
    await expect(friday.getByRole("link", { name: /^Étape \d : / })).toHaveCount(2)
    // Falaise runs one night only: no choice to make.
    await expect(page.getByRole("combobox", { name: "Jour de visite" })).toHaveCount(1)

    await page.getByRole("combobox", { name: "Jour de visite" }).selectOption("2027-05-22")
    await expect(
      page.getByRole("status").filter({ hasText: `« ${CAEN.title} » est maintenant prévu le` })
    ).toHaveCount(1)
    const saturday = page.getByRole("region", { name: /samedi 22 mai/i })
    await expect(saturday.getByRole("link", { name: `Étape 1 : ${CAEN.title}` })).toBeVisible()
    await expect(friday.getByRole("link", { name: `Étape 1 : ${FALAISE.title}` })).toBeVisible()

    // The choice survives a reload.
    await page.reload()
    await expect(
      page
        .getByRole("region", { name: /samedi 22 mai/i })
        .getByRole("link", { name: `Étape 1 : ${CAEN.title}` })
    ).toBeVisible()
  })
})
