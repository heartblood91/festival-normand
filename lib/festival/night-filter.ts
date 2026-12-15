import type { Prisma } from "@prisma/client"

/**
 * Events open on at least one of the given local calendar days (YYYY-MM-DD). An event
 * running Friday to Saturday is open on both nights: the home page counts and the
 * programme's night filter share this rule, so their numbers agree.
 */
export const overlapsAnyDay = (days: string[]): Prisma.EventWhereInput => ({
  OR: days.map((day) => {
    const dayStart = new Date(`${day}T00:00:00`)
    const dayEnd = new Date(`${day}T23:59:59`)
    return {
      dateStart: { lte: dayEnd },
      OR: [{ dateEnd: { gte: dayStart } }, { dateEnd: null, dateStart: { gte: dayStart } }],
    }
  }),
})
