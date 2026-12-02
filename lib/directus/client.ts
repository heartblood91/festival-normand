import { DIRECTUS_BASE_URL } from "./map"
import type { DirectusEvent } from "./types"

const FIELDS = [
  "id",
  "status",
  "title",
  "description",
  "raison_social",
  "departement",
  "categories",
  "datehorairess",
  "lieu_principaux",
  "organismes",
  "contacts",
  "tarifs",
  "geo",
  "photos.directus_files_id",
  "syndic_object_id",
].join(",")
const PAGE_SIZE = 200
const PAGE_DELAY_MS = 500

// LEGACY_API_URL points e2e runs at e2e/helpers/mock-legacy-api.mjs instead of the old site.
const baseUrl = () => process.env.LEGACY_API_URL?.trim().replace(/\/$/, "") || DIRECTUS_BASE_URL

// The public role ignores `filter[...]`: fetch everything and filter client-side.
export const fetchDirectusEvents = async (): Promise<DirectusEvent[]> => {
  const all: DirectusEvent[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await fetch(
      `${baseUrl()}/items/evenements?limit=${PAGE_SIZE}&offset=${offset}&fields=${FIELDS}`
    )
    if (!response.ok) throw new Error(`Directus error: ${response.status}`)
    const batch = ((await response.json()) as { data: DirectusEvent[] }).data
    all.push(...batch)
    if (batch.length < PAGE_SIZE) return all
    await new Promise((resolve) => setTimeout(resolve, PAGE_DELAY_MS))
  }
}
