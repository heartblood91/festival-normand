const getDateLocale = (locale: string): string => (locale === "en" ? "en-US" : "fr-FR")

// Event dates are stored as naive local times (midnight UTC for a plain day): read them in UTC
// so a browser outside France does not move them to the previous or next day.
const TIME_ZONE = "UTC"
// Publication dates are real instants.
const PUBLICATION_TIME_ZONE = "Europe/Paris"

export const formatEventDate = (date: Date | string, locale: string): string =>
  new Intl.DateTimeFormat(getDateLocale(locale), {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(new Date(date))

export const formatNewsDate = (date: Date | string, locale: string): string =>
  new Intl.DateTimeFormat(getDateLocale(locale), {
    timeZone: PUBLICATION_TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date))

export const formatFullDate = (date: Date | string, locale: string): string =>
  new Intl.DateTimeFormat(getDateLocale(locale), {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date))

/** "vendredi 29 mai 2026", or a collapsed range such as "vendredi 29 – samedi 30 mai 2026". */
export const formatFullDateRange = (
  start: Date | string,
  end: Date | string | null | undefined,
  locale: string
): string => {
  const format = new Intl.DateTimeFormat(getDateLocale(locale), {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
  return end ? format.formatRange(new Date(start), new Date(end)) : format.format(new Date(start))
}

export const formatTime = (time: string | undefined): string | undefined => {
  if (!time) return undefined
  return time.slice(0, 5)
}

const sameDay = (a: Date, b: Date): boolean =>
  a.getUTCFullYear() === b.getUTCFullYear() &&
  a.getUTCMonth() === b.getUTCMonth() &&
  a.getUTCDate() === b.getUTCDate()

/**
 * Renders a single date or a date range. Collapses to a single date when start
 * and end fall on the same day, and shares the month when both are in it:
 * "sam. 22 – dim. 23 mai", "Sat, May 22 – Sun, May 23".
 */
export const formatEventDateRange = (
  start: Date | string,
  end: Date | string | null | undefined,
  locale: string
): string => {
  const startDate = new Date(start)
  if (!end) return formatEventDate(startDate, locale)

  const endDate = new Date(end)
  if (sameDay(startDate, endDate)) return formatEventDate(startDate, locale)

  return new Intl.DateTimeFormat(getDateLocale(locale), {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "long",
  }).formatRange(startDate, endDate)
}
