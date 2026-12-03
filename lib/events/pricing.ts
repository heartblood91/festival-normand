import type { PricingType } from "@prisma/client"

export const PRICING_TYPES = ["UNKNOWN", "FREE", "PAID"] as const satisfies readonly PricingType[]

/** Who a tariff is for: a child or reduced tariff says nothing about the general price. */
export type TariffAudience = "general" | "reduced" | "children"

/** One imported tariff line, whatever the feed (Tourinsoft or v1 Directus). */
export type TariffFacts = {
  audience: TariffAudience
  /** Marked free by the feed (Tourinsoft GRAT, or a "Gratuit…" label). */
  free: boolean
  label: string | null
  min: number | null
  max: number | null
}

/** Both prices of an event: general ("Tout public") and children, plus the child amounts. */
export type AudiencePricing = {
  pricingType: PricingType
  childrenPricingType: PricingType
  childrenPriceMin: number | null
  childrenPriceMax: number | null
}

export const isFreeLabel = (label: string | null | undefined) => /^\s*gratuit/i.test(label ?? "")

const CHILD_PATTERN = /enfant|jeune|moins de \d+\s*ans|-\s*de\s*\d+\s*ans|-\s?\d+\s*ans/i
const REDUCED_PATTERN = /r[ée]duit/i

/** Audience of a feed without tariff codes (v1 Directus), read from its label and complement. */
export const audienceFromText = (...texts: (string | null | undefined)[]): TariffAudience => {
  const text = texts.filter(Boolean).join(" ")
  if (CHILD_PATTERN.test(text)) return "children"
  if (REDUCED_PATTERN.test(text)) return "reduced"
  return "general"
}

const isEmptyTariff = (tariff: TariffFacts) =>
  !tariff.free && !tariff.label && tariff.min === null && tariff.max === null

const hasAmount = (tariff: TariffFacts) => tariff.min !== null || tariff.max !== null
const costsSomething = (tariff: TariffFacts) => (tariff.min ?? 0) > 0 || (tariff.max ?? 0) > 0
// Free only when the feed says so or gives 0 €: a tariff without an amount is not free.
const isFreeTariff = (tariff: TariffFacts) =>
  !costsSomething(tariff) && (tariff.free || tariff.min === 0 || tariff.max === 0)

const UNKNOWN_PRICING: AudiencePricing = {
  pricingType: "UNKNOWN",
  childrenPricingType: "UNKNOWN",
  childrenPriceMin: null,
  childrenPriceMax: null,
}

/**
 * Never infers a price we don't have:
 * - no tariff → both UNKNOWN;
 * - every tariff free, one of them a free tariff for everyone (GRAT) → both FREE;
 * - child tariffs set the children's price only: "0 € Tarif enfant" alone leaves adults UNKNOWN;
 * - the general price is PAID when a general or reduced tariff costs something, or a general
 *   tariff is named without an amount; a lone "0 € Tarif réduit" leaves it UNKNOWN.
 */
export const pricingFromTariffs = (tariffs: TariffFacts[]): AudiencePricing => {
  const known = tariffs.filter((tariff) => !isEmptyTariff(tariff))
  if (known.length === 0) return UNKNOWN_PRICING

  const freeForAll =
    known.every(isFreeTariff) &&
    known.some((tariff) => tariff.free && tariff.audience !== "children")
  if (freeForAll) {
    return { ...UNKNOWN_PRICING, pricingType: "FREE", childrenPricingType: "FREE" }
  }

  const children = known.filter((tariff) => tariff.audience === "children")
  const paidChildren = children.filter(costsSomething)
  const childrenPricingType: PricingType =
    paidChildren.length > 0
      ? "PAID"
      : children.length > 0 && children.every(isFreeTariff)
        ? "FREE"
        : "UNKNOWN"
  const amounts = paidChildren.flatMap((tariff) =>
    [tariff.min, tariff.max].filter((amount): amount is number => amount !== null)
  )

  const others = known.filter((tariff) => tariff.audience !== "children")
  const generalPaid =
    others.some(costsSomething) ||
    others.some((tariff) => tariff.audience === "general" && !tariff.free && !hasAmount(tariff))

  return {
    pricingType: generalPaid ? "PAID" : "UNKNOWN",
    childrenPricingType,
    childrenPriceMin: amounts.length > 0 ? Math.min(...amounts) : null,
    childrenPriceMax: amounts.length > 0 ? Math.max(...amounts) : null,
  }
}

export type PricingLabels = {
  free: string
  freeForAll: string
  paid: string
  unknown: string
  /** Lower-case values used after "Adultes :" / "Enfants :". */
  freeShort: string
  paidShort: string
  unknownShort: string
  adults: (value: string) => string
  children: (value: string) => string
}

/** Labels from the `events` messages namespace. */
export const pricingLabelsFrom = (
  t: (key: string, values?: Record<string, string>) => string
): PricingLabels => ({
  free: t("free"),
  freeForAll: t("pricingFreeForAll"),
  paid: t("pricingPaid"),
  unknown: t("pricingUnknown"),
  freeShort: t("pricingFreeShort"),
  paidShort: t("pricingPaidShort"),
  unknownShort: t("pricingUnknownShort"),
  adults: (value) => t("pricingAdults", { value }),
  children: (value) => t("pricingChildren", { value }),
})

export type PricingDisplay = {
  /** One or two short tags, e.g. ["Gratuit pour tous"] or ["Adultes : …", "Enfants : …"]. */
  tags: string[]
  /** Free-text price, shown under the tags (or alone, when there is no tag). */
  detail: string | null
}

type PricingInput = {
  pricingType: PricingType
  childrenPricingType: PricingType
  childrenPriceMin: number | null
  childrenPriceMax: number | null
  /** Editor's or imported free text, already localized. */
  pricing: string | null | undefined
}

/** "5 €", "3–5 €" in French; "€5", "€3–5" in English. */
export const formatEuros = (min: number | null, max: number | null, locale: string) => {
  const low = min ?? max
  const high = max ?? min
  if (low === null || high === null) return null
  const cents = Number.isInteger(low) && Number.isInteger(high) ? 0 : 2
  const format = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents,
    maximumFractionDigits: cents,
  })
  return low === high ? format.format(low) : format.formatRange(low, high)
}

/**
 * Public price tags. With no children's price, the general price speaks alone (as
 * before); otherwise adults and children each get a tag, so a free child tariff
 * never reads as "Gratuit" for everyone.
 */
export const pricingDisplay = (
  input: PricingInput,
  labels: PricingLabels,
  locale: string
): PricingDisplay => {
  const text = input.pricing?.trim() || null
  const general = input.pricingType
  const children = input.childrenPricingType

  if (general === "FREE" && children !== "PAID") {
    return { tags: [children === "FREE" ? labels.freeForAll : labels.free], detail: null }
  }
  if (children === "UNKNOWN") {
    if (general === "PAID")
      return text ? { tags: [], detail: text } : { tags: [labels.paid], detail: null }
    return { tags: [labels.unknown], detail: null }
  }

  const short = { FREE: labels.freeShort, PAID: labels.paidShort, UNKNOWN: labels.unknownShort }
  const childValue =
    children === "PAID"
      ? (formatEuros(input.childrenPriceMin, input.childrenPriceMax, locale) ?? labels.paidShort)
      : short[children]
  return {
    tags: [labels.adults(short[general]), labels.children(childValue)],
    detail: general === "PAID" ? text : null,
  }
}
