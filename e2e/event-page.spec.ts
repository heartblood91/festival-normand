import { test, expect, type Page } from "@playwright/test"
import { hasDatabase } from "./helpers/db"
import { createEvent, deleteEvents } from "./helpers/event-fixture"

const PHOTOS = [
  "/images/seed/chateau-falaise.jpg",
  "/images/seed/abbaye-hommes.jpg",
  "/images/seed/haras-du-pin.jpg",
]
// Rouen; the fixture venue is in Caen, about 110 km away as the crow flies.
const ROUEN = { latitude: 49.4431, longitude: 1.0993 }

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
    await expect(essential(page, "Quand")).toBeVisible()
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

  test("the lightbox moves with the arrows, closes on Escape and gives the focus back", async ({
    page,
  }) => {
    const event = await create({ startInDays: 20, images: PHOTOS })
    await page.goto(event.url)
    const gallery = page.getByRole("region", { name: "Galerie photos" })
    // Photo 1 is the hero: the gallery starts on photo 2.
    await expect(gallery.getByRole("status")).toHaveText("Photo 2 sur 3")
    const open = gallery.getByRole("button", { name: /^Agrandir : / })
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
    await dialog.getByRole("button", { name: "Photo précédente" }).click()
    await expect(position).toHaveText("Photo 2 sur 3")

    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(open).toBeFocused()
    // The gallery followed the lightbox.
    await expect(gallery.getByRole("status")).toHaveText("Photo 2 sur 3")
  })

  test.describe("Me situer", () => {
    test.use({ geolocation: ROUEN, permissions: ["geolocation"] })

    test("shows the distance as the crow flies, only after a click", async ({ page }) => {
      const event = await create({ startInDays: 20 })
      await page.goto(event.url)
      const section = page.getByRole("region", { name: "Y aller" })
      const status = section.getByRole("status")
      await expect(status).toHaveText("Votre position n'est pas enregistrée.")
      await expect(section.getByRole("link", { name: /Itinéraire/ })).toHaveAttribute(
        "href",
        /^https:\/\/www\.google\.com\/maps\/dir\//
      )

      const locate = section.getByRole("button", { name: "Me situer" })
      await locate.click()
      await expect(status).toHaveText(/^Vous êtes à 1[01]\d km à vol d'oiseau\.$/)

      await section.getByRole("button", { name: "Masquer ma position" }).click()
      await expect(status).toHaveText("Votre position n'est pas enregistrée.")
      await expect(locate).toBeFocused()
    })
  })
})
