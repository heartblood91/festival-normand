import type { PricingType } from "@prisma/client"

export const PRICING_TYPES = ["UNKNOWN", "FREE", "PAID"] as const satisfies readonly PricingType[]

/** One imported tariff line, whatever the feed (Tourinsoft or v1 Directus). */
export type TariffFacts = {
  free: boolean
  min: number | null
  max: number | null
}

const isEmptyTariff = (tariff: TariffFacts & { label: string | null }) =>
  !tariff.free && !tariff.label && tariff.min === null && tariff.max === null

export const isFreeLabel = (label: string | null | undefined) => /^\s*gratuit/i.test(label ?? "")

/**
 * Free only when every tariff costs nothing and at least one is labelled free:
 * "0 € Tarif enfant" alone says nothing about adults, so it stays PAID and its
 * text is shown as is. No tariff at all is UNKNOWN, never free.
 */
export const pricingTypeFromTariffs = (
  tariffs: (TariffFacts & { label: string | null })[]
): PricingType => {
  const known = tariffs.filter((tariff) => !isEmptyTariff(tariff))
  if (known.length === 0) return "UNKNOWN"
  const costsNothing = (tariff: TariffFacts) => (tariff.min ?? 0) === 0 && (tariff.max ?? 0) === 0
  const free =
    known.every((tariff) => costsNothing(tariff) && (tariff.free || tariff.min === 0)) &&
    known.some((tariff) => tariff.free)
  return free ? "FREE" : "PAID"
}

export type PricingLabels = { free: string; paid: string; unknown: string }

/** Public price line: FREE and UNKNOWN use fixed copy, PAID the editor's or imported text. */
export const pricingLabel = (
  type: PricingType,
  text: string | null | undefined,
  labels: PricingLabels
): string => {
  if (type === "FREE") return labels.free
  if (type === "PAID") return text?.trim() || labels.paid
  return labels.unknown
}
