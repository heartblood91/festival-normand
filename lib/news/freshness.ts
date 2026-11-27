/** News older than this stays on /actualites but leaves the home page. */
export const NEWS_FRESH_DAYS = 270

const DAY_MS = 24 * 60 * 60 * 1000

export const isFreshNews = (publishedAt: string | Date | null | undefined, now: Date): boolean => {
  if (!publishedAt) return false
  const published = new Date(publishedAt).getTime()
  if (Number.isNaN(published)) return false
  return now.getTime() - published <= NEWS_FRESH_DAYS * DAY_MS
}
