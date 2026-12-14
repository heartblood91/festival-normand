import { removeAccents } from "@/lib/utils"
import { formatCity } from "@/lib/text/title-case"

export type CityCount = { city: string; count: number }

/** "Alençon", "ALENCON" and " alencon " are one town for the search. */
export const cityKey = (city: string) => removeAccents(city.trim().toLocaleLowerCase("fr"))

// Accents first (they cannot be restored from "ALENCON"), then mixed case.
const spellingScore = (city: string) =>
  (removeAccents(city) !== city ? 2 : 0) + (city !== city.toLocaleUpperCase("fr") ? 1 : 0)

/**
 * One suggestion per town, whatever its case or accents in the data: the best spelling
 * wins (accented, mixed case, then the most used), sorted alphabetically.
 */
export const uniqueCities = (rows: CityCount[]): string[] => {
  const groups = new Map<string, CityCount[]>()
  for (const row of rows) {
    const city = row.city.trim()
    if (!city) continue
    const key = cityKey(city)
    groups.set(key, [...(groups.get(key) ?? []), { city, count: row.count }])
  }
  return [...groups.values()]
    .map((spellings) => {
      const [best] = [...spellings].sort(
        (a, b) =>
          spellingScore(b.city) - spellingScore(a.city) ||
          b.count - a.count ||
          a.city.localeCompare(b.city, "fr")
      )
      return formatCity(best.city)
    })
    .sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }))
}
