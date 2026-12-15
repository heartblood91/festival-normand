import { describe, expect, it } from "vitest"
import type { Prisma } from "@prisma/client"
import { overlapsAnyDay } from "./night-filter"

type NightEvent = { dateStart: Date; dateEnd: Date | null }

type DayClause = {
  dateStart: { lte: Date }
  OR: Array<{ dateEnd?: { gte: Date } | null; dateStart?: { gte: Date } }>
}

// Evaluates the clause the way Postgres would, for one event.
const eventOnNights = (clause: Prisma.EventWhereInput, event: NightEvent) =>
  ((clause.OR ?? []) as DayClause[]).some(
    (day) =>
      event.dateStart <= day.dateStart.lte &&
      day.OR.some((alt) =>
        alt.dateEnd === null
          ? event.dateEnd === null && event.dateStart >= alt.dateStart!.gte
          : event.dateEnd !== null && event.dateEnd >= alt.dateEnd!.gte
      )
  )

const night = (code: string) => `2027-05-${code}`

const isOn = (event: NightEvent, codes: string[]) =>
  eventOnNights(overlapsAnyDay(codes.map(night)), event)

describe("overlapsAnyDay", () => {
  // Stored the way the Tourinsoft sync stores them: dates at midnight.
  const fridayToSaturday = {
    dateStart: new Date("2027-05-21T00:00:00"),
    dateEnd: new Date("2027-05-22T00:00:00"),
  }

  it("counts a Friday–Saturday event on both nights, not on Sunday", () => {
    expect(isOn(fridayToSaturday, ["21"])).toBe(true)
    expect(isOn(fridayToSaturday, ["22"])).toBe(true)
    expect(isOn(fridayToSaturday, ["23"])).toBe(false)
  })

  it("counts a one-day event on its night only", () => {
    const saturday = { dateStart: new Date("2027-05-22T20:00:00"), dateEnd: null }
    expect(isOn(saturday, ["21"])).toBe(false)
    expect(isOn(saturday, ["22"])).toBe(true)
    expect(isOn(saturday, ["23"])).toBe(false)
  })

  it("counts an event spanning the whole weekend on every night", () => {
    const weekend = {
      dateStart: new Date("2027-05-21T18:00:00"),
      dateEnd: new Date("2027-05-23T23:00:00"),
    }
    expect(["21", "22", "23"].every((code) => isOn(weekend, [code]))).toBe(true)
  })

  it("matches any of several nights", () => {
    const sunday = { dateStart: new Date("2027-05-23T20:00:00"), dateEnd: null }
    expect(isOn(sunday, ["21", "23"])).toBe(true)
    expect(isOn(sunday, ["21", "22"])).toBe(false)
  })
})
