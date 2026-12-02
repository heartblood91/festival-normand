import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { test, expect } from "@playwright/test"
import { editorCredentials, loginAsEditor, MISSING_EDITOR } from "./helpers/admin"
import { hasDatabase, query } from "./helpers/db"
import { MOCK_ALT } from "./helpers/mock-answers.mjs"

// Needs the app and the sync to use e2e/helpers/mock-openrouter.mjs: the alt
// texts are its fixed answer. Feed photos are the app's own seed images.
const BASE_URL = process.env.BASE_URL || `http://127.0.0.1:${process.env.E2E_PORT ?? 3010}`
const OFFERS_DIR = "test-results/tourinsoft-offers"

type Offer = Record<string, unknown> & { SyndicObjectID: string }

const photo = (file: string) => ({
  Photo: { Url: `${BASE_URL}/images/seed/${file}`, Credit: "Office de tourisme e2e" },
})

const offer = (id: string, updated: string, changes: Partial<Offer> = {}): Offer => ({
  SyndicObjectID: id,
  NomOffre: `Lanternes au château ${id}`,
  Descriptif: "Visite nocturne aux lanternes dans la cour du château.",
  Insee: "14118",
  Updated: updated,
  Categories: [{ ThesCode: "ILLUM" }],
  LieuPrincipals: [{ Adresse1: "Château ducal", Codepostal: "14000", Lieuprincipal: "CAEN" }],
  DateHorairess: [{ Datedebut: "2027-05-21T00:00:00", Datefin: "2027-05-22T00:00:00" }],
  GmapLatitude: "49.18",
  GmapLongitude: "-0.37",
  Photoss: [photo("chateau-falaise.jpg")],
  ...changes,
})

// The feed moved on: another place and another photo.
const updatedOffer = (id: string) =>
  offer(id, "2026-11-20T10:00:00", {
    LieuPrincipals: [{ Adresse1: "Abbaye aux Hommes", Codepostal: "14000", Lieuprincipal: "CAEN" }],
    Photoss: [photo("abbaye-hommes.jpg")],
  })

const runIds: string[] = []

const sync = (offers: Offer[]) => {
  mkdirSync(OFFERS_DIR, { recursive: true })
  const file = `${OFFERS_DIR}/${randomUUID()}.json`
  writeFileSync(file, JSON.stringify(offers))
  const output = execFileSync("pnpm", ["-s", "tsx", "e2e/helpers/tourinsoft-sync.ts", file], {
    stdio: ["ignore", "pipe", "pipe"],
  })
  const { runId } = JSON.parse(output.toString().trim().split("\n").at(-1) ?? "{}")
  runIds.push(runId)
}

type Stored = {
  id: string
  location: string
  human_action_at: Date | null
  cover_image: string | null
  cover_image_alt_fr: string | null
  cover_image_alt_by_ai: boolean
  sources: string[]
  pending: string[]
}

const stored = async (tourinsoftId: string) => {
  const [event] = await query<Stored>(
    `SELECT e.id, e.location, e.human_action_at, e.cover_image, e.cover_image_alt_fr,
       e.cover_image_alt_by_ai,
       ARRAY(SELECT p.source_url FROM photos p WHERE p.event_id = e.id ORDER BY p."order") AS sources,
       ARRAY(SELECT c.field FROM tourinsoft_changes c
             WHERE c.event_id = e.id AND c.status = 'PENDING' ORDER BY c.field) AS pending
     FROM events e WHERE e.tourinsoft_id = $1`,
    [tourinsoftId]
  )
  return event
}

const sourceFile = (url: string) => url.split("/").at(-1)

test.describe("Tourinsoft sync after an editor's first action", () => {
  test.describe.configure({ mode: "serial" })
  test.skip(!editorCredentials(), MISSING_EDITOR)
  test.skip(!hasDatabase(), "Needs DATABASE_URL to run the sync")

  const untouched = `E2E-${randomUUID().slice(0, 8)}`
  const edited = `E2E-${randomUUID().slice(0, 8)}`

  test.beforeAll(() => {
    sync([offer(untouched, "2026-11-01T10:00:00"), offer(edited, "2026-11-01T10:00:00")])
  })

  test.afterAll(async () => {
    await query("DELETE FROM events WHERE tourinsoft_id = ANY($1)", [[untouched, edited]])
    await query("DELETE FROM sync_runs WHERE id = ANY($1)", [runIds])
  })

  test.beforeEach(async ({ page }) => {
    await loginAsEditor(page)
  })

  test("an untouched event takes the new feed values, photo included, and its new cover is described", async ({
    page,
  }) => {
    const before = await stored(untouched)
    expect(before.sources.map(sourceFile)).toEqual(["chateau-falaise.jpg"])
    expect(before.cover_image_alt_fr).toBe(MOCK_ALT.fr)

    sync([updatedOffer(untouched)])

    const after = await stored(untouched)
    expect(after.human_action_at).toBeNull()
    expect(after.location).toBe("Abbaye aux Hommes")
    expect(after.sources.map(sourceFile)).toEqual(["abbaye-hommes.jpg"])
    expect(after.pending).toEqual([])
    // The new cover lost the old text and got its own.
    expect(after.cover_image).not.toBe(before.cover_image)
    expect(after.cover_image_alt_fr).toBe(MOCK_ALT.fr)
    expect(after.cover_image_alt_by_ai).toBe(true)

    await page.goto(`/fr/admin/events/${after.id}/edit`)
    await expect(page.getByLabel("Texte alternatif (FR) *")).toHaveValue(MOCK_ALT.fr)
    await expect(page.getByText("Généré par IA")).toBeVisible()
    await expect(
      page.getByRole("region", { name: /Modifications Tourinsoft à valider/ })
    ).toHaveCount(0)
  })

  test("after an editor's save, every feed change waits for a choice, photo included", async ({
    page,
  }) => {
    const { id } = await stored(edited)
    await page.goto(`/fr/admin/events/${id}/edit`)
    await expect(page.getByLabel("Texte alternatif (FR) *")).toHaveValue(MOCK_ALT.fr)
    await page.getByRole("button", { name: "Mettre à jour" }).first().click()
    await expect.poll(async () => (await stored(edited)).human_action_at).not.toBeNull()

    sync([updatedOffer(edited)])

    const held = await stored(edited)
    expect(held.location).toBe("Château ducal")
    expect(held.sources.map(sourceFile)).toEqual(["chateau-falaise.jpg"])
    expect(held.pending).toEqual(["location", "photos"])

    await page.goto(`/fr/admin/events/${id}/edit`)
    const panel = page.getByRole("region", { name: "Modifications Tourinsoft à valider (2)" })
    await expect(panel).toContainText("Abbaye aux Hommes")
    await expect(panel).toContainText("abbaye-hommes.jpg")

    await panel.getByRole("button", { name: "Accepter la version Tourinsoft (Photos)" }).click()
    await expect(
      page.getByRole("region", { name: "Modifications Tourinsoft à valider (1)" })
    ).toBeVisible({ timeout: 15_000 })
    const accepted = await stored(edited)
    expect(accepted.sources.map(sourceFile)).toEqual(["abbaye-hommes.jpg"])
    expect(accepted.location).toBe("Château ducal")
    expect(accepted.pending).toEqual(["location"])
  })
})
