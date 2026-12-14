import { test, expect, type Page } from "@playwright/test"
import { hasDatabase } from "./helpers/db"
import { pressUntilOn } from "./helpers/press"
import { createEvent, deleteEvents } from "./helpers/event-fixture"
import { mockPlaceSearch } from "./helpers/place-search"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { DEFAULT_EVENT_IMAGE } from "@/lib/events/default-image"

const PHOTOS = [
  "/images/seed/chateau-falaise.jpg",
  "/images/seed/abbaye-hommes.jpg",
  "/images/seed/haras-du-pin.jpg",
]
// Rouen; the fixture venue is in Caen, about 110 km away as the crow flies.
const ROUEN = { latitude: 49.4431, longitude: 1.0993 }
const VENUE = { latitude: 49.1817, longitude: -0.3714 }

const essential = (page: Page, label: string) =>
  page
    .getByTestId("event-essentials")
    .locator("div", { has: page.locator("dt", { hasText: label }) })
    .locator("dd")

test.describe("Event page v2", () => {
  test.skip(!hasDatabase(), "Needs DATABASE_URL to create events")

  const ids: string[] = []
  const create = async (fixture: Parameters<typeof createEvent>[0]) => {
    const event = await createEvent(fixture)
    ids.push(event.id)
    return event
  }

  test.afterAll(async () => {
    await deleteEvents(ids)
  })

  test("the photo comes first, then the title and the essentials", async ({ page }) => {
    const event = await create({ startInDays: 20, images: PHOTOS })
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(event.url)
    const hero = page.locator("article figure").first()
    const title = page.getByRole("heading", { level: 1 })
    const heroBox = await hero.boundingBox()
    const titleBox = await title.boundingBox()
    expect(heroBox!.y + heroBox!.height).toBeLessThanOrEqual(titleBox!.y)
    expect(titleBox!.y + titleBox!.height).toBeLessThanOrEqual(768)

    await expect(
      page.getByRole("region", { name: "Informations pratiques" }).locator("dt")
    ).toHaveText(["Quand", "Où", "Tarif", "Accessibilité"])
    await expect(essential(page, "Accessibilité")).toHaveText("Non renseignée")
  })

  test("a festival poster as cover yields to the real photos and stays out of the gallery", async ({
    page,
  }) => {
    const title = `Affiche e2e ${Date.now()}`
    const event = await create({ startInDays: 20, title, images: [DEFAULT_EVENT_IMAGE, ...PHOTOS] })
    await page.goto(event.url)
    const hero = page.locator("article figure").first().locator("img")
    await expect(hero).toHaveAttribute("src", /chateau-falaise/)
    await expect(page.getByTestId("event-illustration")).toHaveCount(0)
    const gallery = page.getByRole("region", { name: "Galerie photos" })
    await expect(gallery.getByRole("status")).toHaveText("Photo 2 sur 3")
    await expect(gallery.locator("img[src*='4c704134']")).toHaveCount(0)

    // The programme card makes the same choice.
    await page.goto(`/fr/evenements?search=${encodeURIComponent(title)}`)
    const card = page.locator(`a[href$="/evenement/${event.slug}"] img`)
    await expect(card).toHaveAttribute("src", /chateau-falaise/)
  })

  test("the editor preview makes the same photo choice", async ({ page }) => {
    test.skip(!editorCredentials(), MISSING_EDITOR)
    const event = await create({ startInDays: 20, images: [DEFAULT_EVENT_IMAGE, ...PHOTOS] })
    await loginAsEditor(page)
    await page.goto(`/fr/admin/preview/event/${event.id}`)
    await expect(page.locator("article figure img").first()).toHaveAttribute(
      "src",
      /chateau-falaise/
    )
    await expect(page.locator("article img[src*='4c704134']")).toHaveCount(0)
  })

  test("without a photo of its own, the poster shows whole, small and decorative", async ({
    page,
  }) => {
    const event = await create({ startInDays: 20 })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(event.url)
    await expect(page.locator("article figure")).toHaveCount(0)
    const illustration = page.getByTestId("event-illustration")
    const poster = illustration.locator("img")
    await expect(poster).toHaveAttribute("alt", "")
    await expect(poster).toHaveCSS("object-fit", "contain")
    expect((await illustration.boundingBox())!.height).toBeLessThanOrEqual(120)
    await expect(page.getByRole("region", { name: "Galerie photos" })).toHaveCount(0)

    // A short screen (landscape phone, 200 % zoom) goes straight to the title and the dates.
    await page.setViewportSize({ width: 683, height: 384 })
    await expect(illustration).toBeHidden()
    const title = page.getByRole("heading", { level: 1 })
    expect((await title.boundingBox())!.y).toBeLessThan(384)
  })

  test("at 1366×768 a two-line title and the whole essentials line fit above the fold", async ({
    page,
  }) => {
    const event = await create({
      startInDays: 20,
      lengthDays: 2,
      images: PHOTOS,
      title: "Visite nocturne aux lanternes de l'Abbaye aux Hommes et de ses jardins",
    })
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(event.url)
    const title = page.getByRole("heading", { level: 1 })
    const lineHeight = await title.evaluate((h1) => parseFloat(getComputedStyle(h1).lineHeight))
    expect(Math.round((await title.boundingBox())!.height / lineHeight)).toBe(2)

    const values = page.getByTestId("event-essentials").locator("dd")
    await expect(values).toHaveCount(4)
    for (const value of await values.all()) {
      const box = await value.boundingBox()
      expect(box!.y + box!.height).toBeLessThanOrEqual(768)
    }
  })

  test("the price never shows an unknown price as free", async ({ page }) => {
    const free = await create({
      startInDays: 20,
      pricingType: "FREE",
      pricingFr: "Gratuit (moins de 10 ans)",
    })
    const paid = await create({
      startInDays: 20,
      pricingType: "PAID",
      pricingFr: "8 € plein tarif",
    })
    const paidNoText = await create({ startInDays: 20, pricingType: "PAID" })
    const unknown = await create({ startInDays: 20, pricingType: "UNKNOWN", pricingFr: "Gratuit" })

    for (const [event, label] of [
      [free, "Gratuit"],
      [paid, "8 € plein tarif"],
      [paidNoText, "Payant"],
      [unknown, "Non communiqué"],
    ] as const) {
      await page.goto(event.url)
      await expect(essential(page, "Tarif")).toHaveText(label)
    }
  })

  test("the price tells adults and children apart", async ({ page }) => {
    // Colombières: only a free child tariff (TAREN 0 €).
    const childrenFree = await create({
      startInDays: 20,
      pricingType: "UNKNOWN",
      childrenPricingType: "FREE",
    })
    // A concert with only a 5 € child tariff.
    const childrenFive = await create({
      startInDays: 20,
      pricingType: "UNKNOWN",
      childrenPricingType: "PAID",
      childrenPrice: 5,
    })
    // Maison Bleue: GRAT + TAREN 0 € + REDUI 0 €.
    const freeForAll = await create({
      startInDays: 20,
      pricingType: "FREE",
      childrenPricingType: "FREE",
    })
    const noTariff = await create({ startInDays: 20, pricingType: "UNKNOWN" })

    for (const [event, tags] of [
      [childrenFree, ["Adultes : non communiqué", "Enfants : gratuit"]],
      [childrenFive, ["Adultes : non communiqué", /^Enfants : 5\s€$/]],
      [freeForAll, ["Gratuit pour tous"]],
      [noTariff, ["Non communiqué"]],
    ] as const) {
      await page.goto(event.url)
      await expect(essential(page, "Tarif").getByTestId("pricing-tag")).toHaveText([...tags])
    }
  })

  test("the lightbox moves with the arrows, closes on Escape and gives the focus back", async ({
    page,
  }) => {
    const event = await create({ startInDays: 20, images: PHOTOS })
    await page.goto(event.url)
    const gallery = page.getByRole("region", { name: "Galerie photos" })
    // Photo 1 is the hero: the gallery starts on photo 2.
    await expect(gallery.getByRole("status")).toHaveText("Photo 2 sur 3")
    // Untitled photos all fall back to the event name: the position tells them apart.
    const open = gallery.getByRole("button", { name: /^Agrandir la photo \d sur 3 : / })
    await expect(open).toHaveAccessibleName(/^Agrandir la photo 2 sur 3 : /)
    await open.focus()
    await page.keyboard.press("Enter")

    const dialog = page.getByRole("dialog", { name: "Photo agrandie" })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole("button", { name: "Fermer" })).toBeFocused()
    const position = dialog.getByText(/^Photo \d sur 3$/)
    await expect(position).toHaveText("Photo 2 sur 3")

    await page.keyboard.press("ArrowRight")
    await expect(position).toHaveText("Photo 3 sur 3")
    await page.keyboard.press("ArrowRight")
    await expect(position).toHaveText("Photo 1 sur 3")
    await page.keyboard.press("ArrowLeft")
    await expect(position).toHaveText("Photo 3 sur 3")
    await page.keyboard.press("Home")
    await expect(position).toHaveText("Photo 1 sur 3")
    await page.keyboard.press("ArrowLeft")
    await expect(position).toHaveText("Photo 3 sur 3")
    await page.keyboard.press("End")
    await expect(position).toHaveText("Photo 3 sur 3")
    await dialog.getByRole("button", { name: "Photo précédente" }).click()
    await expect(position).toHaveText("Photo 2 sur 3")

    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(open).toBeFocused()
    // The gallery followed the lightbox.
    await expect(gallery.getByRole("status")).toHaveText("Photo 2 sur 3")
  })

  test("a touch swipe on the stage changes the photo without opening it", async ({ page }) => {
    const event = await create({ startInDays: 20, images: PHOTOS })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(event.url)
    const gallery = page.getByRole("region", { name: "Galerie photos" })
    const stage = gallery.getByRole("button", { name: /^Agrandir la photo \d sur 3 : / })
    await expect(gallery.getByRole("status")).toHaveText("Photo 2 sur 3")
    await expect(async () => {
      await stage.dispatchEvent("pointerdown", { pointerType: "touch", clientX: 300, clientY: 200 })
      await stage.dispatchEvent("pointerup", { pointerType: "touch", clientX: 150, clientY: 205 })
      await stage.dispatchEvent("click")
      await expect(gallery.getByRole("status")).toHaveText("Photo 3 sur 3", { timeout: 1_000 })
    }).toPass({ timeout: 15_000 })
    await expect(page.getByRole("dialog", { name: "Photo agrandie" })).toBeHidden()
  })

  test("the parcours button confirms what it did", async ({ page }) => {
    const event = await create({ startInDays: 20 })
    await page.goto(event.url)
    const button = page.getByRole("button", {
      name: /^(Ajouter à mon parcours|Dans mon parcours)$/,
    })
    const status = page.getByRole("status").filter({ hasText: /parcours/ })
    await pressUntilOn(button)
    await expect(status).toHaveText("Ajouté à votre parcours (1 étape).")
    await expect(page.getByRole("link", { name: "Voir mon parcours" })).toHaveAttribute(
      "href",
      "/fr/parcours"
    )
    await button.click()
    await expect(status).toHaveText("Retiré de votre parcours.")
  })

  test("explains a refused location and offers a town instead", async ({ page }) => {
    const event = await create({ startInDays: 20 })
    await mockPlaceSearch(page)
    // A stub, so the test does not depend on how the browser treats an ungranted permission.
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_success, error) =>
        error?.({ code: 1, message: "denied" } as GeolocationPositionError)
    })
    await page.goto(event.url)
    const section = page.getByRole("region", { name: "Y aller" })
    const locate = section.getByRole("button", { name: "Me situer" })
    await locate.click()
    await expect(section.getByRole("alert")).toHaveText(
      "La localisation est refusée pour ce site. Vous pouvez l'autoriser dans les réglages du navigateur. Indiquez plutôt votre ville ou votre code postal ci-dessous."
    )
    await expect(locate).not.toHaveAttribute("aria-disabled", "true")

    await section.getByLabel("Ville ou code postal").fill("Bayeux")
    await section.getByRole("button", { name: "Chercher" }).click()
    await section
      .getByRole("list", { name: "Lieux trouvés" })
      .getByRole("button", { name: /Bayeux/ })
      .click()
    // Caen to Bayeux: about 26 km as the crow flies.
    await expect(section.getByRole("status")).toHaveText(
      /^Le lieu est à 2\d km à vol d'oiseau de Bayeux\.$/
    )
    await expect(locate).toBeFocused()
  })

  test.describe("Me situer", () => {
    test.use({ geolocation: ROUEN, permissions: ["geolocation"] })

    test("shows the distance as the crow flies, only after a click", async ({ page, context }) => {
      const event = await create({ startInDays: 20 })
      await page.addInitScript(() => {
        const geo = navigator.geolocation
        const calls = window as unknown as { geoCalls: number }
        const get = geo.getCurrentPosition.bind(geo)
        const watch = geo.watchPosition.bind(geo)
        calls.geoCalls = 0
        geo.getCurrentPosition = (...args) => {
          calls.geoCalls++
          return get(...args)
        }
        geo.watchPosition = (...args) => {
          calls.geoCalls++
          return watch(...args)
        }
      })
      await page.goto(event.url)
      await page.waitForTimeout(2_000)
      expect(await page.evaluate(() => (window as unknown as { geoCalls: number }).geoCalls)).toBe(
        0
      )
      const section = page.getByRole("region", { name: "Y aller" })
      const status = section.getByRole("status")
      await expect(status).toHaveText("Votre position n'est pas enregistrée.")
      const directions = section.getByRole("link", { name: /^Itinéraire/ })
      await expect(directions).toHaveAttribute(
        "href",
        /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/
      )
      await expect(directions).toHaveAttribute("target", "_blank")
      await expect(directions).toHaveAttribute("rel", /noopener/)

      const locate = section.getByRole("button", { name: "Me situer" })
      await locate.click()
      await expect(status).toHaveText(/^Vous êtes à 1[01]\d km à vol d'oiseau\.$/)

      await section.getByRole("button", { name: "Masquer ma position" }).click()
      await expect(status).toHaveText("Votre position n'est pas enregistrée.")
      await expect(locate).toBeFocused()

      // The page accepts a position cached for 5 minutes: reload to read the new one.
      await context.setGeolocation(VENUE)
      await page.reload()
      await locate.click()
      await expect(status).toHaveText("Vous êtes à moins d'un kilomètre.")
    })
  })
})

test.describe("Event page without a working map", () => {
  test.skip(!hasDatabase(), "Needs DATABASE_URL to create events")

  test("a map that cannot start leaves the rest of the page usable", async ({ page }) => {
    const event = await createEvent({ startInDays: 20 })
    try {
      // No WebGL: MapLibre throws while starting, as on old devices.
      await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null
      })
      await page.goto(event.url)
      const section = page.getByRole("region", { name: "Y aller" })
      await section.scrollIntoViewIfNeeded()
      await expect(page.getByText("Un incident technique")).toHaveCount(0)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await expect(section.getByText("Abbaye aux Hommes", { exact: true })).toBeVisible()
      await expect(section.getByRole("button", { name: "Me situer" })).toBeVisible()
    } finally {
      await deleteEvents([event.id])
    }
  })
})
