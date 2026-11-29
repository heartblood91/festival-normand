import { randomUUID } from "node:crypto"
import { query } from "./db"

type EventFixture = {
  /** First day relative to today, in days (negative = already started). */
  startInDays: number
  /** Length in days; 0 for a single-day event. */
  lengthDays?: number
  pricingType?: "FREE" | "PAID" | "UNKNOWN"
  pricingFr?: string | null
  childrenPricingType?: "FREE" | "PAID" | "UNKNOWN"
  /** Children's amount in euros, shown when the children's price is PAID. */
  childrenPrice?: number | null
  images?: string[]
  /** Defaults to a short unique title. */
  title?: string
}

/**
 * Inserts a published event in the local database and returns its slug. The
 * slug is new, so its ISR page renders on the first request with these values.
 */
export const createEvent = async ({
  startInDays,
  lengthDays = 0,
  pricingType = "FREE",
  pricingFr = null,
  childrenPricingType = "UNKNOWN",
  childrenPrice = null,
  images = [],
  title,
}: EventFixture) => {
  const id = `e2e${randomUUID().replaceAll("-", "")}`
  const slug = `e2e-${id.slice(3, 15)}`
  await query(
    `INSERT INTO events (
      id, slug, title_fr, description_fr, location, city, postal_code, department, category,
      date_start, date_end, latitude, longitude, cover_image, images,
      pricing_type, pricing_fr, pricing_type_set_by_editor,
      children_pricing_type, children_price_min, children_price_max,
      featured, accessible, published, published_at, created_at, updated_at
    ) VALUES (
      $1, $2, $3, 'Une visite de test aux lanternes.', 'Abbaye aux Hommes', 'Caen', '14000',
      'CALVADOS', 'VISITES',
      date_trunc('day', now()) + make_interval(days => $4),
      date_trunc('day', now()) + make_interval(days => $4 + $5),
      49.1817, -0.3714, $6, $7::text[],
      $8::"PricingType", $9, true,
      $10::"PricingType", $11, $11,
      false, false, true, now(), now(), now()
    )`,
    [
      id,
      slug,
      title ?? `Visite e2e ${id.slice(3, 9)}`,
      startInDays,
      lengthDays,
      images[0] ?? null,
      images.slice(1),
      pricingType,
      pricingFr,
      childrenPricingType,
      childrenPrice,
    ]
  )
  return { id, slug, url: `/fr/evenement/${slug}` }
}

export const deleteEvents = async (ids: string[]) => {
  if (ids.length) await query("DELETE FROM events WHERE id = ANY($1)", [ids])
}
