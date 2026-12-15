export const FAVORITES_STORAGE_KEY = "pel:travel-book"
export const STOP_DAYS_STORAGE_KEY = "pel:travel-book-days"
export const MAX_STOPS = 50
export const MAX_STOPS_PER_DAY = 10

const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const FESTIVAL_TIME_ZONE = "Europe/Paris"

export const isEventId = (value: unknown): value is string =>
  typeof value === "string" && EVENT_ID_PATTERN.test(value)

const dedupe = (ids: string[]) => [...new Set(ids)]

/** Reads the localStorage value; corrupted or foreign data yields an empty list. */
export const parseFavorites = (raw: string | null): string[] => {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? dedupe(parsed.filter(isEventId)).slice(0, MAX_STOPS) : []
  } catch {
    return []
  }
}

/** Festival day ("2027-05-22", Paris time) of each stop, used for the per-day limit. */
export type StopDays = Record<string, string>

export const parseStopDays = (raw: string | null): StopDays => {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([id, day]) => isEventId(id) && typeof day === "string" && DAY_PATTERN.test(day)
      )
    )
  } catch {
    return {}
  }
}

const dayKey = (date: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: FESTIVAL_TIME_ZONE }).format(new Date(date))

/** The festival day a stop counts against; null when the event has no date. */
export const stopDay = (date: string | Date | null | undefined): string | null =>
  date ? dayKey(date) : null

/**
 * Festival nights an event can be visited on: the edition's nights between its first and
 * last day. An event outside the festival nights keeps its first day; no date, no day.
 */
export const visitDays = (
  dateStart: string | Date | null | undefined,
  dateEnd: string | Date | null | undefined,
  nights: string[]
): string[] => {
  const first = stopDay(dateStart)
  if (!first) return []
  const last = stopDay(dateEnd) ?? first
  const open = nights.filter((night) => night >= first && night <= last)
  return open.length > 0 ? open : [first]
}

/** The stored visit day when it is still one of the event's days, else its first one. */
export const resolveVisitDay = (stored: string | undefined, days: string[]): string | null =>
  stored && days.includes(stored) ? stored : (days[0] ?? null)

/** Only the stops still in the parcours count: removed ones leave stale entries behind. */
const stopsOnDay = (ids: string[], days: StopDays, day: string) =>
  ids.filter((id) => days[id] === day).length

export type StopOutcome = "added" | "removed" | "full" | "dayFull"

/** Why a new stop would be refused, or null when it can be added. */
export const refusal = (
  ids: string[],
  days: StopDays,
  day: string | null
): "full" | "dayFull" | null =>
  ids.length >= MAX_STOPS
    ? "full"
    : day && stopsOnDay(ids, days, day) >= MAX_STOPS_PER_DAY
      ? "dayFull"
      : null

/** Adds or removes one stop. A full parcours or day refuses new stops instead of dropping old ones. */
export const toggleStop = (
  ids: string[],
  days: StopDays,
  id: string,
  day: string | null
): { ids: string[]; days: StopDays; outcome: StopOutcome } => {
  if (ids.includes(id)) return { ids: ids.filter((item) => item !== id), days, outcome: "removed" }
  const refused = refusal(ids, days, day)
  if (refused) return { ids, days, outcome: refused }
  return { ids: [...ids, id], days: day ? { ...days, [id]: day } : days, outcome: "added" }
}

export type IncomingStop = { id: string; day: string | null }

export type MergeResult = {
  ids: string[]
  days: StopDays
  added: number
  already: number
  /** Refused because the parcours holds MAX_STOPS stops. */
  skipped: number
  /** Refused because their day already holds MAX_STOPS_PER_DAY stops. */
  skippedDay: number
}

/** Appends shared stops after the visitor's own: no duplicates, never past the limits. */
export const mergeStops = (
  current: string[],
  days: StopDays,
  incoming: IncomingStop[]
): MergeResult =>
  incoming
    .filter(
      (stop, index) =>
        isEventId(stop.id) && incoming.findIndex((other) => other.id === stop.id) === index
    )
    .reduce<MergeResult>(
      (result, stop) => {
        if (result.ids.includes(stop.id)) return { ...result, already: result.already + 1 }
        const refused = refusal(result.ids, result.days, stop.day)
        if (refused === "full") return { ...result, skipped: result.skipped + 1 }
        if (refused === "dayFull") return { ...result, skippedDay: result.skippedDay + 1 }
        return {
          ...result,
          ids: [...result.ids, stop.id],
          days: stop.day ? { ...result.days, [stop.id]: stop.day } : result.days,
          added: result.added + 1,
        }
      },
      { ids: current, days, added: 0, already: 0, skipped: 0, skippedDay: 0 }
    )

/** Canonical form of a selection: valid, unique and sorted ids. */
export const normalizeEventIds = (ids: unknown[]): string[] =>
  dedupe(ids.filter(isEventId)).sort().slice(0, MAX_STOPS)

type GroupableEvent = {
  id: string
  city: string | null
  dateStart: string | null
  timeStart: string | null
}

export type TravelBookGroup<T> = {
  key: string
  /** Day or commune; null groups the events without one. */
  label: string | null
  events: T[]
}

export type TravelBookGrouping = "date" | "place"

/** "vendredi 21 mai" for a date or a "2027-05-21" festival day. */
export const dayLabel = (date: string, locale: string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", {
    timeZone: FESTIVAL_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(DAY_PATTERN.test(date) ? `${date}T12:00:00Z` : date))

const byStart = (a: GroupableEvent, b: GroupableEvent) =>
  (a.dateStart ?? "").localeCompare(b.dateStart ?? "") ||
  (a.timeStart ?? "99").localeCompare(b.timeStart ?? "99")

/**
 * Groups by festival day or by commune; the unknown group always comes last. `dayOf` gives
 * the visit day chosen for an event that runs several nights ("2027-05-22").
 */
export const groupTravelBook = <T extends GroupableEvent>(
  events: T[],
  grouping: TravelBookGrouping,
  locale: string,
  dayOf?: (event: T) => string | null
): TravelBookGroup<T>[] => {
  const groups = new Map<string, TravelBookGroup<T>>()
  const sorted = [...events].sort(byStart)

  for (const event of sorted) {
    const day = grouping === "date" && dayOf ? dayOf(event) : null
    const value = grouping === "date" ? (day ?? event.dateStart) : event.city?.trim() || null
    const key = value === null ? "" : grouping === "date" ? dayKey(value) : value
    const label = value === null ? null : grouping === "date" ? dayLabel(value, locale) : value
    const group = groups.get(key) ?? { key, label, events: [] }
    group.events.push(event)
    groups.set(key, group)
  }

  return [...groups.values()].sort((a, b) => {
    if (a.label === null) return 1
    if (b.label === null) return -1
    return a.key.localeCompare(b.key, locale, { sensitivity: "base" })
  })
}
