import { test, expect, type Locator, type Page } from "@playwright/test"
import { pressUntilOn } from "./helpers/press"
import { hasDatabase, query } from "./helpers/db"
import { mockPlaceSearch, positionUnavailable } from "./helpers/place-search"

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
const START_KEY = "pel:travel-book-start"
const TRIP_KEY = "pel:travel-book-trip"

// Two days of the seed, every stop with a start time and a position.
// Friday: Caen 20:00, then Falaise and Argentan both at 21:00.
const ARGENTAN = {
  slug: "eglise-saint-germain-argentan-lumiere",
  title: "L'église Saint-Germain d'Argentan en lumière",
}
// Saturday: Pirou and Le Bec both at 14:00, then Bayeux at 18:00.
const PIROU = { slug: "animations-chateau-pirou", title: "Animations au Château de Pirou" }
const BEC = {
  slug: "animations-medievales-bec-hellouin",
  title: "Animations médiévales à l'Abbaye du Bec-Hellouin",
}
const BESSIN = { slug: "exposition-lumieres-bessin", title: "Exposition 'Lumières sur le Bessin'" }
const SATURDAY = "2027-05-22"

/**
 * Answers the three setup questions ahead (no return, Google Maps), so the tests that are not
 * about the setup reach the list and the map directly. A test can still store other answers.
 */
const skipTripSetup = (page: Page) =>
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

const readStart = (page: Page) =>
  page.evaluate((key) => window.localStorage.getItem(key), START_KEY)

/** Puts the six stops of Friday and Saturday in the parcours, as if added from their pages. */
const seedTwoDays = async (page: Page) => {
  const friday = [CAEN, FALAISE, ARGENTAN].map((stop) => stop.slug)
  const slugs = [...friday, PIROU.slug, BEC.slug, BESSIN.slug]
  const rows = await query<{ id: string; slug: string }>(
    "SELECT id, slug FROM events WHERE slug = ANY($1)",
    [slugs]
  )
  expect(rows).toHaveLength(slugs.length)
  await page.goto("/fr/parcours")
  await seedStorage(
    page,
    rows.map((row) => row.id),
    Object.fromEntries(
      rows.map((row) => [row.id, friday.includes(row.slug) ? FIXTURE_DAY : SATURDAY])
    )
  )
  await page.reload()
}

const dayOf = (page: Page, name: RegExp) => page.getByRole("region", { name })

const stopLinks = (page: Page, name: RegExp) =>
  dayOf(page, name).getByRole("link", { name: /^Étape \d+ : / })

/** A stop of the list by its title, not the navigation links that name it too. */
const stopLink = (scope: Page | Locator, stop: { title: string }) =>
  scope.getByRole("link", {
    name: new RegExp(`^Étape \\d+ : ${stop.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
  })

const stopNames = (...stops: { title: string }[]) =>
  stops.map((stop, index) => `Étape ${index + 1} : ${stop.title}`)

const saturdayRoute = (page: Page, from?: string, app = "Google Maps") =>
  dayOf(page, /samedi 22 mai/i).getByRole("link", {
    name: `Itinéraire du jour ${from ? `depuis ${from} ` : ""}dans ${app} (samedi 22 mai, nouvelle fenêtre)`,
  })

const pickBayeux = async (picker: Locator) => {
  await picker.getByLabel("Ville ou adresse de départ").fill("Bayeux")
  await picker.getByRole("button", { name: "Chercher" }).click()
  await picker
    .getByRole("list", { name: "Lieux trouvés" })
    .getByRole("button", { name: /Bayeux/ })
    .click()
}

test.describe("Mon parcours", () => {
  test.beforeEach(({ page }) => skipTripSetup(page))

  test("an empty parcours points to the programme", async ({ page }) => {
    await page.goto("/fr/parcours")
    await expect(page.getByRole("heading", { level: 1, name: "Mon parcours" })).toBeVisible()
    await expect(page.getByText("Votre parcours est vide.")).toBeVisible()
    await expect(page.getByRole("link", { name: "Parcourir le programme" })).toHaveAttribute(
      "href",
      "/fr/evenements"
    )
  })

  test("the page keeps its height while the browser reads the parcours", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto("/fr/parcours")
    await expect(page.getByText("Votre parcours est vide.")).toBeVisible()
    const shift = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let total = 0
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as (PerformanceEntry & {
              value: number
              hadRecentInput: boolean
            })[]) {
              if (!entry.hadRecentInput) total += entry.value
            }
          }).observe({ type: "layout-shift", buffered: true })
          setTimeout(() => resolve(total), 300)
        })
    )
    // Good CLS threshold; the server HTML used to grow by 300 px at hydration (0.19).
    expect(shift).toBeLessThan(0.1)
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
    await expect(stopLink(page, CAEN)).toHaveCount(0)
    await expect(
      page.getByRole("status").filter({ hasText: "Retiré de votre parcours." })
    ).toHaveCount(1)
    // Focus moves to the next stop's remove button rather than the page body.
    await expect(
      page.getByRole("button", { name: `Retirer « ${FALAISE.title} » de mon parcours` })
    ).toBeFocused()

    await page.reload()
    await expect(stopLink(page, FALAISE)).toBeVisible()
    await expect(stopLink(page, CAEN)).toHaveCount(0)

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
      await expect(stopLink(other, FALAISE)).toBeVisible()
      await expect(stopLink(other, CAEN)).toBeVisible()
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
    await expect(stopLink(page, FALAISE)).toBeVisible()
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

  test.describe("start point and days", () => {
    test.skip(!hasDatabase(), "Needs DATABASE_URL to read the fixtures' ids")

    test("each day restarts at 1, follows the times, then the shortest way", async ({ page }) => {
      test.setTimeout(90_000)
      await seedTwoDays(page)
      await expect(page.getByText("6 étapes · 2 jours", { exact: true })).toBeVisible()

      // Falaise and Argentan share 21:00: Falaise is nearer to Caen.
      await expect(stopLinks(page, /vendredi 21 mai/i)).toHaveText(
        stopNames(CAEN, FALAISE, ARGENTAN)
      )
      // Pirou and Le Bec share 14:00: starting at Le Bec makes the shorter day.
      const saturday = dayOf(page, /samedi 22 mai/i)
      await expect(stopLinks(page, /samedi 22 mai/i)).toHaveText(stopNames(BEC, PIROU, BESSIN))

      // Without a routing server, no invented drive time: the navigation app gives them, and
      // only an impossible gap is flagged.
      await expect(
        page.getByText(
          "Votre application de navigation donne les temps de route et les kilomètres de chaque jour.",
          { exact: true }
        )
      ).toBeVisible()
      await expect(page.getByText(/≈|vol d'oiseau \(/)).toHaveCount(0)
      // Le Bec and Pirou both start at 14:00, far apart; Bayeux at 18:00 leaves enough time.
      await expect(saturday.getByTestId("leg-tight")).toHaveText(
        /^Trajet serré : l'étape 1 et celle-ci commencent toutes deux à 14:00, à 1\d\d km à vol d'oiseau\. Vérifiez le temps de route dans votre application de navigation\.$/
      )

      // Without a start point Google Maps starts from wherever the visitor is.
      const route = saturdayRoute(page)
      await expect(route).toHaveAttribute(
        "href",
        "https://www.google.com/maps/dir/?api=1&destination=49.2764%2C-0.7024&waypoints=49.2311%2C0.7236%7C49.1636%2C-1.5631&travelmode=driving"
      )
      await expect(route).toHaveAttribute("target", "_blank")
      await expect(route).toHaveAttribute("rel", "noopener noreferrer")

      // And one link per drive, to open when leaving the previous stop.
      await expect(saturday.getByRole("link", { name: /^Y aller avec Google Maps/ })).toHaveCount(3)
      await expect(
        saturday.getByRole("link", {
          name: `Y aller avec Google Maps (${PIROU.title}, nouvelle fenêtre)`,
        })
      ).toHaveAttribute(
        "href",
        "https://www.google.com/maps/dir/?api=1&destination=49.1636%2C-1.5631&travelmode=driving"
      )
      // No start point, no way back.
      await expect(saturday.getByRole("link", { name: /^Rentrer avec/ })).toHaveCount(0)
    })

    test("a start point found by town orders the stops from there and is kept", async ({
      page,
    }) => {
      test.setTimeout(120_000)
      await positionUnavailable(page)
      await mockPlaceSearch(page)
      await seedTwoDays(page)

      const picker = page.getByRole("region", { name: "Point de départ" })
      await picker.getByRole("button", { name: "Me localiser" }).click()
      await expect(
        picker.getByRole("status").filter({ hasText: "Votre appareil n'a pas pu" })
      ).toHaveText(
        "Votre appareil n'a pas pu donner sa position : localisation désactivée, ou ni GPS ni Wi-Fi disponible. Cherchez plutôt une ville ou une adresse ci-dessous."
      )
      await expect(picker.getByLabel("Ville ou adresse de départ")).toBeFocused()
      await pickBayeux(picker)

      await expect(picker.getByText("Départ : Bayeux", { exact: true })).toBeVisible()
      await expect(picker.getByRole("button", { name: "Changer le point de départ" })).toBeFocused()
      await expect(
        page.getByRole("status").filter({
          hasText: "Point de départ : Bayeux. Les étapes sont classées à partir de ce point.",
        })
      ).toHaveCount(1)

      // From Bayeux, Pirou is the nearer of the 14:00 stops; the 18:00 stop stays last.
      await expect(stopLinks(page, /samedi 22 mai/i)).toHaveText(stopNames(PIROU, BEC, BESSIN))
      await expect(stopLinks(page, /vendredi 21 mai/i)).toHaveText(
        stopNames(CAEN, FALAISE, ARGENTAN)
      )
      // The day routes now leave from Bayeux, and say so.
      await expect(saturdayRoute(page, "Bayeux")).toHaveAttribute(
        "href",
        "https://www.google.com/maps/dir/?api=1&origin=49.2782%2C-0.7023&destination=49.2764%2C-0.7024&waypoints=49.1636%2C-1.5631%7C49.2311%2C0.7236&travelmode=driving"
      )

      // Kept in this browser only, and still there after a reload.
      expect(JSON.parse((await readStart(page)) ?? "null")).toEqual({
        label: "Bayeux",
        latitude: 49.2782,
        longitude: -0.7023,
      })
      await page.reload()
      await expect(picker.getByText("Départ : Bayeux", { exact: true })).toBeVisible()

      // The map shows one day at a time, so the numbers of two days never mix.
      const map = page.getByRole("region", { name: "Carte du parcours" })
      const friday = map.getByRole("radio", { name: "vendredi 21" })
      await expect(friday).toBeChecked()
      await expect(
        map.getByText("Étapes du vendredi 21 mai, numérotées comme dans la liste", { exact: true })
      ).toBeVisible()
      await friday.focus()
      await page.keyboard.press("ArrowRight")
      await expect(map.getByRole("radio", { name: "samedi 22" })).toBeChecked()
      await expect(
        map.getByText("Étapes du samedi 22 mai, numérotées comme dans la liste", { exact: true })
      ).toBeVisible()
      await expect(map.getByText("Point de départ : Bayeux", { exact: true })).toBeVisible()
      // Headless browsers may lack WebGL: check the pins only when the map could draw.
      const start = map.locator(".pel-map-start")
      if (
        await start.waitFor({ timeout: 10_000 }).then(
          () => true,
          () => false
        )
      ) {
        await expect(start).toHaveAttribute("aria-label", "Point de départ : Bayeux")
        await expect(map.locator(".pel-map-target:not(.pel-map-start)")).toHaveCount(3)
        await expect(map.locator(".pel-map-target:not(.pel-map-start)").first()).toHaveAttribute(
          "aria-label",
          /^\d\. /
        )
      }

      await picker.getByRole("button", { name: "Retirer le point de départ" }).click()
      await expect(picker.getByRole("button", { name: "Me localiser" })).toBeFocused()
      await expect(stopLinks(page, /samedi 22 mai/i)).toHaveText(stopNames(BEC, PIROU, BESSIN))
      expect(await readStart(page)).toBeNull()
    })
  })

  test("the old travel book URLs are gone", async ({ page }) => {
    expect((await page.goto("/fr/carnet"))?.status()).toBe(404)
    expect((await page.goto("/fr/carnet/3f0c2b1e-8d4a-4c6f-9b2e-1a2b3c4d5e6f"))?.status()).toBe(404)
  })
})

test.describe("Mon parcours setup", () => {
  test.skip(!hasDatabase(), "Needs DATABASE_URL to read the fixtures' ids")

  test("three questions come before the map, and the answers stay changeable", async ({ page }) => {
    test.setTimeout(120_000)
    await positionUnavailable(page)
    await mockPlaceSearch(page)
    await seedTwoDays(page)

    const setup = page.getByTestId("trip-setup")
    await expect(
      setup.getByRole("heading", { level: 2, name: "Avant d'afficher la carte" })
    ).toBeVisible()
    await expect(page.getByRole("region", { name: "Carte du parcours" })).toHaveCount(0)
    // The return only makes sense from a start point.
    await expect(setup.getByText(/^Indiquez d'abord un point de départ/)).toBeVisible()
    await expect(setup.getByRole("radio", { name: /^Oui, je reviens/ })).toHaveCount(0)

    await pickBayeux(setup.getByRole("region", { name: "1. D'où partez-vous ?" }))
    await expect(setup.getByText("Départ : Bayeux", { exact: true })).toBeVisible()
    await setup.getByRole("radio", { name: "Oui, je reviens à mon point de départ" }).check()
    const waze = setup.getByRole("radio", { name: "Waze", exact: true })
    await expect(waze).toHaveAccessibleDescription(
      "Un lien par étape : Waze guide vers un seul lieu à la fois."
    )
    await waze.check()
    await setup.getByRole("button", { name: "Voir mon parcours" }).click()

    // Straight to the first day, with the answers kept in this browser.
    await expect(setup).toHaveCount(0)
    await expect(page.getByRole("heading", { level: 2, name: /vendredi 21 mai/i })).toBeFocused()
    expect(
      JSON.parse((await page.evaluate((key) => localStorage.getItem(key), TRIP_KEY)) ?? "null")
    ).toEqual({ returnToStart: true, navApp: "waze" })

    // Waze guides to one place at a time: a link per stop, and one to get back.
    const saturday = dayOf(page, /samedi 22 mai/i)
    await expect(saturday.getByRole("link", { name: /^Itinéraire/ })).toHaveCount(0)
    await expect(saturday.getByRole("link", { name: /^Y aller avec Waze/ })).toHaveCount(3)
    await expect(
      saturday.getByRole("link", { name: `Y aller avec Waze (${PIROU.title}, nouvelle fenêtre)` })
    ).toHaveAttribute("href", "https://waze.com/ul?ll=49.1636%2C-1.5631&navigate=yes")
    await expect(
      saturday.getByRole("link", { name: "Rentrer avec Waze (Bayeux, nouvelle fenêtre)" })
    ).toHaveAttribute("href", "https://waze.com/ul?ll=49.2782%2C-0.7023&navigate=yes")
    const map = page.getByRole("region", { name: "Carte du parcours" })
    await expect(map.getByText("Départ et retour : Bayeux", { exact: true })).toBeVisible()

    // The answers stay at hand above the parcours.
    await page.getByRole("combobox", { name: "Application de navigation" }).selectOption("apple")
    await expect(saturday.getByRole("link", { name: /^Y aller avec Waze/ })).toHaveCount(0)
    await expect(
      saturday.getByRole("link", {
        name: `Y aller avec Apple Plans (${PIROU.title}, nouvelle fenêtre)`,
      })
    ).toHaveAttribute("href", "https://maps.apple.com/?daddr=49.1636%2C-1.5631&dirflg=d")
    const appleBack = saturday.getByRole("link", {
      name: "Rentrer avec Apple Plans (Bayeux, nouvelle fenêtre)",
    })
    await expect(appleBack).toHaveAttribute(
      "href",
      "https://maps.apple.com/?daddr=49.2782%2C-0.7023&dirflg=d"
    )
    await expect(saturdayRoute(page, "Bayeux", "Apple Plans")).toHaveAttribute(
      "href",
      "https://maps.apple.com/directions?source=49.2782%2C-0.7023&destination=49.2782%2C-0.7023&waypoint=49.1636%2C-1.5631&waypoint=49.2311%2C0.7236&waypoint=49.2764%2C-0.7024&mode=driving"
    )

    await page.getByRole("combobox", { name: "Fin de journée" }).selectOption("no")
    await expect(saturdayRoute(page, "Bayeux", "Apple Plans")).toHaveAttribute(
      "href",
      "https://maps.apple.com/directions?source=49.2782%2C-0.7023&destination=49.2764%2C-0.7024&waypoint=49.1636%2C-1.5631&waypoint=49.2311%2C0.7236&mode=driving"
    )
    await expect(map.getByText("Point de départ : Bayeux", { exact: true })).toBeVisible()
    await expect(appleBack).toHaveCount(0)
  })
})
