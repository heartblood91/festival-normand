// "DOUVRES-LA-DELIVRANDE" → "Douvres-La-Delivrande" (best-effort: accents are not restored).
export const toTitleCase = (value: string): string =>
  value
    .toLowerCase()
    .replace(
      /(^|[\s'-])([a-zà-ÿ])/g,
      (_, separator: string, char: string) => separator + char.toUpperCase()
    )

// Articles and prepositions inside a French place name are written in lower case.
const PARTICLES = new Set([
  "au",
  "aux",
  "de",
  "des",
  "du",
  "en",
  "et",
  "la",
  "le",
  "les",
  "lès",
  "lez",
  "sous",
  "sur",
])
const ELIDED = new Set(["d", "l"])
const APOSTROPHE = /^['’]$/

const isShouted = (word: string) =>
  word.length > 1 && word === word.toLocaleUpperCase("fr") && word !== word.toLocaleLowerCase("fr")

const capitalize = (word: string) =>
  word.charAt(0).toLocaleUpperCase("fr") + word.slice(1).toLocaleLowerCase("fr")

/**
 * Towns are shown the French way, whatever their case in the data (older editions stored
 * many in capitals): "BAGNOLES DE L'ORNE" → "Bagnoles de l'Orne", "Dives-Sur-Mer" →
 * "Dives-sur-Mer". The first word keeps its capital ("Le Havre", "L'Aigle"); accents
 * missing from the data are not restored.
 */
export const formatCity = (city: string | null | undefined): string => {
  const parts = (city?.trim() ?? "").split(/([\s'’-])/)
  return parts
    .map((part, index) => {
      const word = isShouted(part) ? capitalize(part) : part
      if (index === 0) return word
      const lower = word.toLocaleLowerCase("fr")
      const elided = ELIDED.has(lower) && APOSTROPHE.test(parts[index + 1] ?? "")
      return PARTICLES.has(lower) || elided ? lower : word
    })
    .join("")
}
