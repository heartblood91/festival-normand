import rows from "@/lib/quality/normandy-communes.json"
import { distanceKm } from "@/lib/geo/distance"
import { comparisonKey, levenshtein, withoutArticle } from "@/lib/quality/text"

export type Commune = {
  name: string
  /** INSEE department code: 14, 27, 50, 61 or 76 */
  departmentCode: string
  postalCodes: string[]
  latitude: number
  longitude: number
  /** Former commune merged into a new one; its name is still in use. */
  delegated: boolean
}

type CommuneRow = [string, string, string[], number, number, number]

export const COMMUNES: Commune[] = (rows as CommuneRow[]).map(
  ([name, departmentCode, postalCodes, latitude, longitude, delegated]) => ({
    name,
    departmentCode,
    postalCodes,
    latitude,
    longitude,
    delegated: delegated === 1,
  })
)

const groupBy = (keyOf: (commune: Commune) => string) => {
  const index = new Map<string, Commune[]>()
  for (const commune of COMMUNES) {
    const key = keyOf(commune)
    index.set(key, [...(index.get(key) ?? []), commune])
  }
  return index
}

const BY_KEY = groupBy((commune) => comparisonKey(commune.name))
const BY_KEY_WITHOUT_ARTICLE = groupBy((commune) => withoutArticle(comparisonKey(commune.name)))

type Hints = { postalCode?: string | null; departmentCode?: string | null }

// Homonyms exist across departments (Saint-Aubin-sur-Mer in 14 and 76): the
// postal code, then the department, then a current commune decide.
const rank = (commune: Commune, { postalCode, departmentCode }: Hints) =>
  (postalCode && commune.postalCodes.includes(postalCode) ? 4 : 0) +
  (departmentCode && commune.departmentCode === departmentCode ? 2 : 0) +
  (commune.delegated ? 0 : 1)

const best = (candidates: Commune[], hints: Hints): Commune =>
  [...candidates].sort((a, b) => rank(b, hints) - rank(a, hints))[0]

/** The official commune a written town name refers to, whatever its casing or accents. */
export const findCommune = (city: string, hints: Hints = {}): Commune | null => {
  const key = comparisonKey(city)
  if (!key) return null
  const candidates = BY_KEY.get(key) ?? BY_KEY_WITHOUT_ARTICLE.get(withoutArticle(key))
  return candidates ? best(candidates, hints) : null
}

/** Current communes (not former delegated ones) served by a postal code. */
export const communesOfPostalCode = (postalCode: string): Commune[] =>
  COMMUNES.filter((commune) => !commune.delegated && commune.postalCodes.includes(postalCode))

/** Closest name among the communes of a postal code, for typos ("Grangue" → "Grangues"). */
export const closestCommuneName = (city: string, postalCode: string): Commune | null => {
  const key = comparisonKey(city)
  if (!key) return null
  const maxDistance = Math.max(1, Math.floor(key.length / 6))
  const scored = COMMUNES.filter((commune) => commune.postalCodes.includes(postalCode))
    .map((commune) => ({ commune, distance: levenshtein(key, comparisonKey(commune.name)) }))
    .filter(({ distance }) => distance <= maxDistance)
    .sort((a, b) => a.distance - b.distance)
  return scored[0]?.commune ?? null
}

type Point = { latitude: number; longitude: number }

export const nearestCommune = (
  point: Point,
  departmentCode?: string
): { commune: Commune; distanceKm: number } | null => {
  let nearest: { commune: Commune; distanceKm: number } | null = null
  for (const commune of COMMUNES) {
    if (departmentCode && commune.departmentCode !== departmentCode) continue
    const distance = distanceKm(point, commune)
    if (!nearest || distance < nearest.distanceKm) nearest = { commune, distanceKm: distance }
  }
  return nearest
}
