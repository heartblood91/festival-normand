const DAY = /^\d{4}-\d{2}-\d{2}$/

const parisOffset = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Paris",
  timeZoneName: "longOffset",
})

/** The instant a Paris day starts, e.g. 2026-07-01 → 2026-06-30T22:00:00Z. */
const parisDayStart = (day: string): Date | null => {
  if (!DAY.test(day)) return null
  const noon = new Date(`${day}T12:00:00Z`)
  if (Number.isNaN(noon.getTime())) return null
  const offset =
    parisOffset
      .formatToParts(noon)
      .find((part) => part.type === "timeZoneName")
      ?.value.replace("GMT", "") || "+00:00"
  return new Date(`${day}T00:00:00${offset}`)
}

/** createdAt bounds for a from/to filter of Paris days, both included. */
export const parisDayRange = (from?: string, to?: string): { gte?: Date; lt?: Date } | null => {
  const start = from ? parisDayStart(from) : null
  const end = to ? parisDayStart(to) : null
  if (!start && !end) return null
  return {
    ...(start ? { gte: start } : {}),
    ...(end ? { lt: new Date(end.getTime() + 24 * 60 * 60 * 1000) } : {}),
  }
}
