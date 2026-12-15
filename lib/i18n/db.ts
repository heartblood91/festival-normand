import type { Locale } from "./config"

const hasText = (value: unknown): boolean => typeof value === "string" && value.trim().length > 0

export const pickLocale = <T extends Record<string, unknown>>(
  item: T,
  locale: Locale,
  field: string
): string => {
  const enField = `${field}En` as keyof T
  const frField = `${field}Fr` as keyof T

  if (locale === "en" && hasText(item[enField])) {
    return item[enField] as string
  }
  return (item[frField] as string) ?? ""
}

/**
 * Localized fields plus `frFallbacks`: the fields shown in French on an English page because
 * no translation exists yet. Screen readers need `lang="fr"` on them (RGAA 8.7, WCAG 3.1.2).
 */
export const localizeEntity = <T extends Record<string, unknown>, F extends string>(
  item: T,
  locale: Locale,
  fields: readonly F[]
): T & { [K in F]: string } & { frFallbacks: F[] } => {
  const result = { ...item } as Record<string, unknown>
  const frFallbacks: F[] = []
  for (const field of fields) {
    result[field] = pickLocale(item, locale, field)
    if (locale === "en" && !hasText(item[`${field}En`]) && hasText(item[`${field}Fr`])) {
      frFallbacks.push(field)
    }
  }
  result.frFallbacks = frFallbacks
  return result as T & { [K in F]: string } & { frFallbacks: F[] }
}

/** `lang` for a localized field: "fr" when the English page shows the French text. */
export const fallbackLang = (
  entity: { frFallbacks?: readonly string[] } | null | undefined,
  field: string
): "fr" | undefined => (entity?.frFallbacks?.includes(field) ? "fr" : undefined)
