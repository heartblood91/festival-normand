// Festival events run over one weekend: an end more than this after the start
// cannot be inferred from a weekday alone.
const MAX_WEEKEND_OFFSET_DAYS = 2

const DAY_MS = 24 * 60 * 60 * 1000

export type EndDateInference = {
  /** Suggested end, ISO day (yyyy-mm-dd), never before the start. */
  day: string
  /** The end lies in an earlier year than the start: a bulk move left it behind. */
  bulkMoved: boolean
  /** "same-weekday": the old end's weekday in the start's weekend; "same-day": end = start. */
  kind: "same-weekday" | "same-day"
}

const toUtcNoon = (isoDay: string) => new Date(`${isoDay}T12:00:00Z`)

const weekday = (isoDay: string) => toUtcNoon(isoDay).getUTCDay()

const addDays = (isoDay: string, days: number) =>
  new Date(toUtcNoon(isoDay).getTime() + days * DAY_MS).toISOString().slice(0, 10)

/**
 * Suggests an end date for an event whose end is before its start. When the
 * start was moved to a later edition and the end stayed behind, the old end's
 * weekday is the only trace of the event's length: a Saturday end becomes the
 * Saturday of the start's weekend. Otherwise the event becomes a single day.
 */
export const inferEndDate = (startDay: string, endDay: string): EndDateInference => {
  const bulkMoved = endDay.slice(0, 4) < startDay.slice(0, 4)
  if (bulkMoved) {
    const offset = (weekday(endDay) - weekday(startDay) + 7) % 7
    if (offset > 0 && offset <= MAX_WEEKEND_OFFSET_DAYS) {
      return { day: addDays(startDay, offset), bulkMoved, kind: "same-weekday" }
    }
  }
  return { day: startDay, bulkMoved, kind: "same-day" }
}

const longDay = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

const longDayEn = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

/** "samedi 30 mai 2026" */
export const formatLongDay = (isoDay: string) => longDay.format(toUtcNoon(isoDay))

const formatLongDayEn = (isoDay: string) => longDayEn.format(toUtcNoon(isoDay))

const weekdayName = (isoDay: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" }).format(toUtcNoon(isoDay))

/** Plain-French explanation: what is wrong, the probable cause and what the fix does. */
export const explainEndBeforeStart = (startDay: string, endDay: string) => {
  const inference = inferEndDate(startDay, endDay)
  const wrong = `La date de fin (${formatLongDay(endDay)}) est avant la date de début (${formatLongDay(startDay)}) : le site affiche des dates incohérentes.`
  const cause = inference.bulkMoved
    ? `Cause probable : la date de début a été reportée sur l'édition ${startDay.slice(0, 4)} lors d'un déplacement groupé, mais la date de fin est restée celle de ${endDay.slice(0, 4)}.`
    : "Cause probable : une erreur de saisie (dates inversées ou mauvaise année)."
  const fix =
    inference.kind === "same-weekday"
      ? `La correction proposée met la fin au ${formatLongDay(inference.day)} : le même jour de la semaine que l'ancienne fin (${weekdayName(endDay)}), dans le week-end du début. Vérifiez aussi la date de début, déplacée en même temps.`
      : `La correction proposée met la fin au jour du début (${formatLongDay(inference.day)}) : l'événement dure alors une seule journée.${inference.bulkMoved ? "" : " S'il dure plusieurs jours, corrigez plutôt la date de fin à la main."}`
  const messageEn = `The end date (${formatLongDayEn(endDay)}) is before the start date (${formatLongDayEn(startDay)}). ${
    inference.bulkMoved
      ? `The start was probably moved to the ${startDay.slice(0, 4)} edition while the end stayed in ${endDay.slice(0, 4)}.`
      : "Probably a typing mistake."
  } Suggested end: ${formatLongDayEn(inference.day)}.`
  return { inference, messageFr: `${wrong} ${cause} ${fix}`, messageEn }
}
