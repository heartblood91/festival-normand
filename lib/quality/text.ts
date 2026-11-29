/**
 * Lowercase, accent-free comparison key: "Saint Aubin sur mer", "ST-AUBIN-SUR-MER"
 * and "Saint-Aubin-sur-Mer" share one key.
 */
export const comparisonKey = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^ste /, "sainte ")
    .replace(/^st /, "saint ")
    .replace(/ ste /g, " sainte ")
    .replace(/ st /g, " saint ")

const LEADING_ARTICLE = /^(le|la|les|l) /

/** "le mesnil sous jumieges" → "mesnil sous jumieges"; events often drop the article. */
export const withoutArticle = (key: string): string => key.replace(LEADING_ARTICLE, "")

// Linking words stay lowercase inside French place names (Saint-Aubin-sur-Mer).
const LOWERCASE_WORDS = new Set([
  "au",
  "aux",
  "d",
  "de",
  "des",
  "du",
  "en",
  "et",
  "l",
  "la",
  "le",
  "les",
  "lès",
  "lez",
  "sous",
  "sur",
])

/**
 * "MESNIL-SOUS-JUMIEGES" → "Mesnil-sous-Jumieges". Best effort: accents are
 * not restored, which is why official names are preferred when known.
 */
export const frenchTitleCase = (value: string): string =>
  value
    .toLocaleLowerCase("fr")
    .split(/([\s'’-]+)/)
    .map((part, index) =>
      index > 0 && LOWERCASE_WORDS.has(part)
        ? part
        : part.charAt(0).toLocaleUpperCase("fr") + part.slice(1)
    )
    .join("")

/** Edit distance, small strings only (town names). */
export const levenshtein = (a: string, b: string): number => {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
    previous = current
  }
  return previous[b.length]
}
