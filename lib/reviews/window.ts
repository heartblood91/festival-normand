const DAY_MS = 86_400_000

/** Reviews stay open for this many full days after the event's last day. */
export const REVIEW_WINDOW_DAYS = 30

export const REVIEW_STATES = ["upcoming", "open", "closed"] as const
export type ReviewState = (typeof REVIEW_STATES)[number]

/**
 * Reviews open on the first day (dateStart, stored at midnight) and close at the
 * end of the 30th day after the last one (dateEnd, or dateStart for a single day).
 */
export const reviewWindow = (
  dateStart: Date | string,
  dateEnd: Date | string | null | undefined,
  now: Date = new Date()
): { state: ReviewState; opensAt: Date; closesAt: Date } => {
  const opensAt = new Date(dateStart)
  const lastDay = new Date(dateEnd ?? dateStart)
  const closesAt = new Date(lastDay.getTime() + (REVIEW_WINDOW_DAYS + 1) * DAY_MS)
  const state = now < opensAt ? "upcoming" : now < closesAt ? "open" : "closed"
  return { state, opensAt, closesAt }
}
