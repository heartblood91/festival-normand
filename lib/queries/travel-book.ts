import { prisma } from "@/lib/prisma"
import { publicEventWhere } from "@/lib/queries/visibility"
import { EVENT_LIST_SELECT } from "@/lib/queries/events"
import { localizeEntity } from "@/lib/i18n/db"
import { themePin } from "@/lib/themes/marker"
import { activeThemeWhere } from "@/lib/themes/active"
import { getCurrentEdition } from "@/lib/queries/edition"
import { programmeEditionWhere } from "@/lib/festival/programme-edition"
import { normalizeEventIds, visitDays } from "@/lib/travel-book/favorites"
import type { Locale } from "@/lib/i18n/config"

/**
 * Public events of a travel book; unpublished, unknown or past-edition ids drop out silently.
 */
export const getTravelBookEvents = async (ids: unknown[], locale: Locale) => {
  const eventIds = normalizeEventIds(ids)
  if (eventIds.length === 0) return []

  const { year, nights } = await getCurrentEdition()
  const nightDays = nights.map((night) => night.date)
  const events = await prisma.event.findMany({
    where: {
      ...(await publicEventWhere()),
      ...programmeEditionWhere("current", year),
      id: { in: eventIds },
    },
    orderBy: [{ dateStart: "asc" }, { id: "asc" }],
    select: {
      ...EVENT_LIST_SELECT,
      themes: {
        where: activeThemeWhere(year),
        select: { order: true, color: true, markerImage: true },
      },
    },
  })

  return events.map(({ themes, ...event }) => ({
    ...localizeEntity(event, locale, ["title", "coverImageAlt"]),
    dateStart: event.dateStart?.toISOString() ?? null,
    dateEnd: event.dateEnd?.toISOString() ?? null,
    /** Festival nights the visitor can pick for this stop; several for a multi-day event. */
    visitDays: visitDays(event.dateStart, event.dateEnd, nightDays),
    pin: themePin(themes),
  }))
}

export type TravelBookEvent = Awaited<ReturnType<typeof getTravelBookEvents>>[number]
