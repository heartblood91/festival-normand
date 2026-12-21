// Match legacy v1 events against events of the new site when no shared id is
// available. Used by the read-only v1/prod report and the recovery import.
import { slugify } from "@/lib/schemas/event"

export type MatchCandidate = {
  id: string
  title: string
  slug: string
  city: string | null
  latitude: number | null
  longitude: number | null
  dateStart?: Date | null
}

export type MatchSource = {
  title: string
  cities: string[]
  latitude: number | null
  longitude: number | null
  dateStart?: Date | null
}

export type MatchVia = "title+commune" | "slug" | "geo+title" | "geo+date"
export type Match = { candidateId: string; via: MatchVia }

type Point = { latitude: number; longitude: number }

const SAME_SITE_METERS = 250
const SAME_SPOT_METERS = 50
// Below this share of title words, two events at one place are different events.
const SIMILAR_TITLE = 0.5

// Words every PEL title shares; they say nothing about which site it is.
const STOP_WORDS = new Set(
  "les des aux sur pour par dans avec une pierres pierre lumieres lumiere eglise chapelle saint sainte".split(
    " "
  )
)

// What kind of event a title announces: a concert and a guided tour of the same
// chapel are two events, whatever the rest of their titles share.
const KIND_WORDS: Record<string, string> = {
  concert: "concert",
  concerts: "concert",
  recital: "concert",
  chorale: "concert",
  choeur: "concert",
  musique: "concert",
  musical: "concert",
  musicale: "concert",
  visite: "visite",
  visites: "visite",
  guidee: "visite",
  guidees: "visite",
  balade: "visite",
  promenade: "visite",
  exposition: "exposition",
  expositions: "exposition",
  expo: "exposition",
  spectacle: "spectacle",
  theatre: "spectacle",
  conte: "spectacle",
  contes: "spectacle",
  danse: "spectacle",
  projection: "spectacle",
  conference: "conference",
  causerie: "conference",
  atelier: "atelier",
  ateliers: "atelier",
  illumination: "illumination",
  illuminations: "illumination",
  embrasement: "illumination",
}

const words = (text: string) => slugify(text).split("-")

const titleTokens = (title: string, ignore: ReadonlySet<string> = new Set()) =>
  new Set(
    words(title).filter(
      (token) =>
        token.length > 2 && !STOP_WORDS.has(token) && !ignore.has(token) && !/^\d+$/.test(token)
    )
  )

/** Shared words over all words; `ignore` drops words that only name the place. */
export const titleSimilarity = (
  a: string,
  b: string,
  ignore: ReadonlySet<string> = new Set()
): number => {
  const left = titleTokens(a, ignore)
  const right = titleTokens(b, ignore)
  const shared = [...left].filter((token) => right.has(token)).length
  const union = new Set([...left, ...right]).size
  return union === 0 ? 0 : shared / union
}

const kinds = (title: string) =>
  new Set(words(title).flatMap((token) => (KIND_WORDS[token] ? [KIND_WORDS[token]] : [])))

/** Both titles say what they are, and they say different things. */
export const differentKinds = (a: string, b: string): boolean => {
  const left = kinds(a)
  const right = kinds(b)
  return left.size > 0 && right.size > 0 && ![...left].some((kind) => right.has(kind))
}

export const distanceMeters = (a: Point, b: Point): number => {
  const rad = Math.PI / 180
  const dLat = (b.latitude - a.latitude) * rad
  const dLng = (b.longitude - a.longitude) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

const hasPoint = <T extends { latitude: number | null; longitude: number | null }>(
  value: T
): value is T & Point => value.latitude !== null && value.longitude !== null

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

// One formatter for every comparison: a new one per pair (sources × candidates,
// millions of them) filled several GB of memory and froze the server.
const PARIS_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" })
const parisDays = new WeakMap<Date, string>()

const parisDay = (date: Date) => {
  const known = parisDays.get(date)
  if (known) return known
  const day = PARIS_DAY.format(date)
  parisDays.set(date, day)
  return day
}

const titleYears = (title: string) => title.match(/\b20\d{2}\b/g) ?? []

/**
 * Never pair two editions: the dates must fall in the same year, and a title
 * naming a year ("… 2025 …") belongs to that edition only.
 */
const sameEdition = (source: MatchSource, candidate: MatchCandidate) => {
  const sourceYear = source.dateStart ? parisDay(source.dateStart).slice(0, 4) : null
  const candidateYear = candidate.dateStart ? parisDay(candidate.dateStart).slice(0, 4) : null
  if (sourceYear && candidateYear && sourceYear !== candidateYear) return false
  const year = sourceYear ?? candidateYear
  if (!year) return true
  return [...titleYears(source.title), ...titleYears(candidate.title)].every(
    (named) => named === year
  )
}

const sameDay = (source: MatchSource, candidate: MatchCandidate) =>
  Boolean(source.dateStart && candidate.dateStart) &&
  parisDay(source.dateStart as Date) === parisDay(candidate.dateStart as Date)

const communes = (source: MatchSource) => new Set(source.cities.map(slugify))

/** Same place: close points when both have one, otherwise the same commune. */
const samePlace = (source: MatchSource, candidate: MatchCandidate, radius: number) => {
  if (hasPoint(source) && hasPoint(candidate)) return distanceMeters(source, candidate) <= radius
  return communes(source).has(slugify(candidate.city ?? ""))
}

/** Place could not be compared: one side has neither a point nor a commune. */
const placeUnknown = (source: MatchSource, candidate: MatchCandidate) =>
  !(hasPoint(source) && hasPoint(candidate)) &&
  (source.cities.length === 0 || !candidate.city?.trim())

const exactMatch = (source: MatchSource, candidates: MatchCandidate[]): Match | null => {
  const title = slugify(source.title)
  const cities = communes(source)
  const sameTitle = candidates.filter((c) => slugify(c.title) === title)
  const inCommune = sameTitle.find((c) => cities.has(slugify(c.city ?? "")))
  if (inCommune) return { candidateId: inCommune.id, via: "title+commune" }
  // Imports suffix duplicate slugs with `-N`; a known other place rules it out.
  const suffixed = new RegExp(`^${escapeRegExp(title)}-\\d+$`)
  const bySlug = candidates.find(
    (c) =>
      (c.slug === title || suffixed.test(c.slug)) &&
      (placeUnknown(source, c) || samePlace(source, c, SAME_SITE_METERS))
  )
  return bySlug ? { candidateId: bySlug.id, via: "slug" } : null
}

// Passes, strictest first: exact title + commune, title slug (imports suffix
// duplicates with `-N`), then the same place with either a similar title or the
// same day. Only events of the same edition are considered, two titles that
// announce different kinds of event never pair, and no candidate is used twice.
export const matchSources = (
  sources: MatchSource[],
  candidates: MatchCandidate[]
): (Match | null)[] => {
  const eligible = sources.map((source) => candidates.filter((c) => sameEdition(source, c)))
  const exact = sources.map((source, index) => exactMatch(source, eligible[index]))
  const used = new Set(exact.filter((m): m is Match => m !== null).map((m) => m.candidateId))

  const nearby = (index: number, radius: number) => {
    const source = sources[index]
    return eligible[index].filter(
      (c) =>
        !used.has(c.id) && samePlace(source, c, radius) && !differentKinds(source.title, c.title)
    )
  }

  const withTitle = exact.map((match, index) => {
    if (match) return match
    const source = sources[index]
    // Words naming the commune are shared by every event held there.
    const place = new Set(source.cities.flatMap(words))
    const best = nearby(index, SAME_SITE_METERS)
      .map((candidate) => ({
        candidate,
        score: titleSimilarity(
          source.title,
          candidate.title,
          new Set([...place, ...words(candidate.city ?? "")])
        ),
        meters:
          hasPoint(source) && hasPoint(candidate) ? distanceMeters(source, candidate) : Infinity,
      }))
      .filter(({ score }) => score >= SIMILAR_TITLE)
      .sort((a, b) => b.score - a.score || a.meters - b.meters)[0]
    if (!best) return null
    used.add(best.candidate.id)
    return { candidateId: best.candidate.id, via: "geo+title" as const }
  })

  return withTitle.map((match, index) => {
    if (match) return match
    const source = sources[index]
    if (!hasPoint(source)) return null
    const spot = nearby(index, SAME_SPOT_METERS).filter(
      (candidate) => hasPoint(candidate) && sameDay(source, candidate)
    )
    if (spot.length !== 1) return null
    used.add(spot[0].id)
    return { candidateId: spot[0].id, via: "geo+date" as const }
  })
}
