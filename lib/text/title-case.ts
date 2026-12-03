// "DOUVRES-LA-DELIVRANDE" → "Douvres-La-Delivrande" (best-effort: accents are not restored).
export const toTitleCase = (value: string): string =>
  value
    .toLowerCase()
    .replace(
      /(^|[\s'-])([a-zà-ÿ])/g,
      (_, separator: string, char: string) => separator + char.toUpperCase()
    )

/** Older editions stored some towns in capitals; only those are recased for display. */
export const formatCity = (city: string | null | undefined): string => {
  const trimmed = city?.trim() ?? ""
  return trimmed && trimmed === trimmed.toLocaleUpperCase("fr") ? toTitleCase(trimmed) : trimmed
}
