import { cache } from "react"
import { cachedQuery } from "@/lib/cache"
import { prisma } from "@/lib/prisma"
import { publicEventWhere } from "@/lib/queries/visibility"
import { localizeEntity } from "@/lib/i18n/db"
import { searchEventIds } from "@/lib/search"
import { isInNormandyBounds, normandyBoundsWhere } from "@/lib/geo/normandy"
import { roundDistanceKm } from "@/lib/geo/distance"
import { getCurrentEdition } from "@/lib/queries/edition"
import { parseNightCodes } from "@/lib/festival/edition"
import { overlapsAnyDay } from "@/lib/festival/night-filter"
import {
  editionYearWhere,
  programmeEditionWhere,
  type ProgrammeEdition,
} from "@/lib/festival/programme-edition"
import { themePin } from "@/lib/themes/marker"
import { activeThemeWhere } from "@/lib/themes/active"
import { genericCoverUrls } from "@/lib/events/generic-covers"
import { uniqueCities } from "@/lib/text/city-suggestions"
import type { Locale } from "@/lib/i18n/config"
import type { Department, Category, Prisma } from "@prisma/client"

const ITEMS_PER_PAGE = 12

/** Within this distance from the user, "Près de moi" is a strict filter. */
export const NEARBY_RADIUS_KM = 50

export type EventFilters = {
  search?: string
  /** Night codes (day of month) of the current edition, e.g. ["21", "23"] */
  dates?: string[]
  category?: Category
  department?: Department
  accessible?: boolean
  /** Only sites with a Pass Patrimoine page; callers pass it only while the pass is enabled. */
  passPatrimoine?: boolean
  /** Theme slug */
  theme?: string
  /** Current edition, earlier editions or both; no condition when omitted. */
  edition?: ProgrammeEdition
  page?: number
  lat?: number
  lng?: number
}

const haversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export const EVENT_LIST_SELECT = {
  id: true,
  titleFr: true,
  titleEn: true,
  slug: true,
  location: true,
  city: true,
  department: true,
  category: true,
  dateStart: true,
  dateEnd: true,
  timeStart: true,
  timeEnd: true,
  coverImage: true,
  coverImageAltFr: true,
  coverImageAltEn: true,
  // Cards fall back on these when the cover is a festival poster.
  images: true,
  accessible: true,
  latitude: true,
  longitude: true,
  fundraisingUrl: true,
  passPatrimoineUrl: true,
} as const

const buildFilterWhere = async (
  filters: EventFilters,
  overrides?: { key: string; value: string }
): Promise<Prisma.EventWhereInput> => {
  const { search, dates, accessible, theme } = filters
  const where: Prisma.EventWhereInput = await publicEventWhere()

  const dept =
    overrides?.key === "dept"
      ? overrides.value
      : overrides?.key !== "dept"
        ? filters.department
        : undefined
  const cat =
    overrides?.key === "category"
      ? overrides.value
      : overrides?.key !== "category"
        ? filters.category
        : undefined

  if (cat) where.category = cat as Category
  if (dept) where.department = dept as Department
  if (accessible) where.accessible = true
  if (filters.passPatrimoine) where.passPatrimoineUrl = { not: null }
  if (theme) {
    where.themes = { some: { slug: theme, ...activeThemeWhere((await getCurrentEdition()).year) } }
  }

  const and: Prisma.EventWhereInput[] = []

  if (filters.edition) {
    const condition = programmeEditionWhere(filters.edition, (await getCurrentEdition()).year)
    if (condition) and.push(condition)
  }

  if (dates?.length) {
    const edition = await getCurrentEdition()
    const days = edition.nights
      .filter((night) => parseNightCodes(dates, edition).includes(night.code))
      .map((night) => night.date)
    if (days.length) and.push(overlapsAnyDay(days))
  }

  if (search) {
    and.push({ id: { in: await searchEventIds(search) } })
  }

  if (and.length) {
    where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), ...and]
  }

  return where
}

export const getEvents = async (filters: EventFilters = {}, locale: Locale = "fr") => {
  const cacheKey = JSON.stringify(filters)
  const { year } = await getCurrentEdition()

  return cachedQuery(
    async () => {
      const { page = 1, lat, lng } = filters
      const skip = (page - 1) * ITEMS_PER_PAGE
      const where = await buildFilterWhere(filters)
      const isNearby = lat !== undefined && lng !== undefined

      const [rawEvents, total] = await Promise.all([
        prisma.event.findMany({
          where,
          // Many events share the same night: without a unique tie-breaker,
          // OFFSET pagination returns overlapping pages and some events never show.
          orderBy: isNearby ? undefined : [{ dateStart: "asc" }, { id: "asc" }],
          ...(isNearby ? {} : { skip, take: ITEMS_PER_PAGE }),
          select: EVENT_LIST_SELECT,
        }),
        prisma.event.count({ where }),
      ])

      let nearestDistanceKm: number | null = null
      const events = isNearby
        ? (() => {
            const withDistance = rawEvents
              .map((e) => ({
                ...e,
                distance:
                  e.latitude && e.longitude
                    ? haversineDistance(lat, lng, e.latitude, e.longitude)
                    : Infinity,
              }))
              .sort((a, b) => a.distance - b.distance)
            nearestDistanceKm = withDistance[0]?.distance ?? null
            return withDistance.slice(skip, skip + ITEMS_PER_PAGE)
          })()
        : rawEvents

      const serialized = events.map((e) => {
        const { distance, ...event } = { distance: Infinity, ...e }
        return {
          ...localizeEntity(event, locale, ["title", "coverImageAlt"]),
          dateStart: event.dateStart?.toISOString() ?? null,
          dateEnd: event.dateEnd?.toISOString() ?? null,
          // Straight-line km from the visitor's rounded position, only when sorting by distance.
          distanceKm: isNearby && Number.isFinite(distance) ? roundDistanceKm(distance) : null,
        }
      })

      const outsideRadius =
        isNearby &&
        nearestDistanceKm !== null &&
        Number.isFinite(nearestDistanceKm) &&
        nearestDistanceKm > NEARBY_RADIUS_KM

      return {
        events: serialized,
        total,
        page,
        totalPages: Math.ceil(total / ITEMS_PER_PAGE),
        outsideRadius,
        nearestDistanceKm:
          nearestDistanceKm !== null && Number.isFinite(nearestDistanceKm)
            ? Math.round(nearestDistanceKm)
            : null,
      }
    },
    ["events-list", locale, cacheKey, String(year)],
    { revalidate: 300, tags: ["events"] }
  )()
}

export type EventListItem = Awaited<ReturnType<typeof getEvents>>["events"][number]
/** What a card needs: only the programme sorted by distance knows how far each event is. */
export type EventCardItem = Omit<EventListItem, "distanceKm"> & { distanceKm?: number | null }

/** Other published events with valid coordinates, sorted by distance.
 *  No cap by default — show all so the map paints a regional picture of the
 *  festival. Pass a limit only when you really need a top-N. */
export const getNeighbourEvents = async (
  excludeSlug: string,
  lat: number,
  lng: number,
  locale: Locale,
  editionYear: number,
  limit?: number
) =>
  cachedQuery(
    async () => {
      const candidates = await prisma.event.findMany({
        where: {
          ...(await publicEventWhere()),
          ...editionYearWhere(editionYear),
          slug: { not: excludeSlug },
          ...normandyBoundsWhere,
          NOT: [{ latitude: null }, { longitude: null }],
        },
        select: {
          id: true,
          slug: true,
          titleFr: true,
          titleEn: true,
          latitude: true,
          longitude: true,
          city: true,
          category: true,
          dateStart: true,
          dateEnd: true,
        },
      })

      const sorted = candidates
        .map((e) => ({
          ...localizeEntity(e, locale, ["title"]),
          distance:
            e.latitude && e.longitude
              ? haversineDistance(lat, lng, e.latitude, e.longitude)
              : Infinity,
        }))
        .filter((e) => Number.isFinite(e.distance))
        .filter((e) => isInNormandyBounds({ latitude: e.latitude, longitude: e.longitude }))
        .sort((a, b) => a.distance - b.distance)

      const capped = typeof limit === "number" ? sorted.slice(0, limit) : sorted

      return capped.map((e) => ({
        id: e.id,
        slug: e.slug,
        title: e.title,
        frFallbacks: e.frFallbacks,
        latitude: e.latitude as number,
        longitude: e.longitude as number,
        city: e.city,
        category: e.category,
        dateStart: e.dateStart?.toISOString() ?? null,
        dateEnd: e.dateEnd?.toISOString() ?? null,
        distanceKm: Math.round(e.distance * 10) / 10,
      }))
    },
    [
      "event-neighbours",
      excludeSlug,
      locale,
      String(editionYear),
      limit === undefined ? "all" : String(limit),
    ],
    { revalidate: 1800, tags: ["events"] }
  )()

export type NeighbourEvent = Awaited<ReturnType<typeof getNeighbourEvents>>[number]

/** Festival visuals among event covers; deduplicated per request, as every card asks. */
export const getGenericCoverUrls = cache(async () =>
  cachedQuery(
    async () => {
      const covers = await prisma.event.groupBy({
        by: ["coverImage", "city"],
        where: { published: true, coverImage: { not: null } },
      })
      return genericCoverUrls(covers)
    },
    ["generic-covers"],
    { revalidate: 1800, tags: ["events"] }
  )()
)

export const getEventBySlug = async (slug: string, locale: Locale = "fr") => {
  const { year } = await getCurrentEdition()
  return cachedQuery(
    async () => {
      const event = await prisma.event.findFirst({
        where: { ...(await publicEventWhere()), slug },
        include: {
          photos: {
            orderBy: { order: "asc" },
            select: { url: true, credit: true, title: true, order: true, altFr: true, altEn: true },
          },
          themes: {
            where: activeThemeWhere(year),
            orderBy: [{ order: "asc" }, { nameFr: "asc" }],
            select: { slug: true, nameFr: true, nameEn: true, color: true },
          },
          associations: {
            orderBy: [{ order: "asc" }, { createdAt: "asc" }],
            select: { id: true, name: true, url: true, logo: true },
          },
        },
        omit: { socialLinksCheckedAt: true, descriptionFalcSourceHash: true },
      })
      if (!event) return null
      return {
        ...localizeEntity(event, locale, ["title", "description", "pricing", "coverImageAlt"]),
        // The easy-to-read version exists in French only.
        descriptionFalc: locale === "fr" ? event.descriptionFalc : null,
        photos: event.photos.map(({ altFr, altEn, ...photo }) => ({
          ...photo,
          alt: (locale === "en" && altEn?.trim()) || altFr,
          altLang: locale === "en" && !altEn?.trim() && altFr?.trim() ? ("fr" as const) : undefined,
        })),
        themes: event.themes.map((theme) => ({
          slug: theme.slug,
          name: localizeEntity(theme, locale, ["name"]).name,
          color: theme.color,
        })),
        dateStart: event.dateStart?.toISOString() ?? null,
        dateEnd: event.dateEnd?.toISOString() ?? null,
        createdAt: event.createdAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
      }
    },
    ["event-detail", "v4", slug, locale, String(year)],
    { revalidate: 1800, tags: ["events", "themes"] }
  )()
}

export type EventDetail = NonNullable<Awaited<ReturnType<typeof getEventBySlug>>>

export const getAllFilteredEventsForMap = async (
  filters: EventFilters = {},
  locale: Locale = "fr"
) => {
  const cacheKey = JSON.stringify(filters)
  const { year } = await getCurrentEdition()

  return cachedQuery(
    async () => {
      const events = await prisma.event.findMany({
        where: {
          ...(await buildFilterWhere(filters)),
          ...normandyBoundsWhere,
        },
        orderBy: { dateStart: "asc" },
        select: {
          id: true,
          titleFr: true,
          titleEn: true,
          slug: true,
          category: true,
          latitude: true,
          longitude: true,
          dateStart: true,
          dateEnd: true,
          timeStart: true,
          city: true,
          coverImage: true,
          themes: {
            where: activeThemeWhere(year),
            select: { order: true, color: true, markerImage: true },
          },
        },
      })
      return events.map(({ themes, ...e }) => ({
        ...localizeEntity(e, locale, ["title"]),
        dateStart: e.dateStart?.toISOString() ?? null,
        dateEnd: e.dateEnd?.toISOString() ?? null,
        pin: themePin(themes),
      }))
    },
    ["events-map", locale, cacheKey, String(year)],
    { revalidate: 300, tags: ["events", "themes"] }
  )()
}

export type MapEventItem = Awaited<ReturnType<typeof getAllFilteredEventsForMap>>[number]

/** Published events of one edition, before any visitor filter: decides the default programme. */
export const countEditionEvents = async (edition: ProgrammeEdition) => {
  const { year } = await getCurrentEdition()
  return cachedQuery(
    async () => prisma.event.count({ where: await buildFilterWhere({ edition }) }),
    ["edition-events-count", edition, String(year)],
    { revalidate: 300, tags: ["events"] }
  )()
}

/**
 * Towns offered while typing a search: only those of the programme being browsed (its
 * edition and filters), one spelling per town, so a suggestion never leads to no result.
 */
export const getProgrammeCities = async (filters: EventFilters = {}) => {
  const scope = { ...filters, search: undefined, page: undefined, lat: undefined, lng: undefined }
  const { year } = await getCurrentEdition()

  return cachedQuery(
    async () => {
      const rows = await prisma.event.groupBy({
        by: ["city"],
        where: await buildFilterWhere(scope),
        _count: { _all: true },
      })
      return uniqueCities(rows.map((row) => ({ city: row.city, count: row._count._all })))
    },
    ["programme-cities", "v1", JSON.stringify(scope), String(year)],
    { revalidate: 300, tags: ["events"] }
  )()
}

export const getFilterCounts = async (filters: EventFilters = {}) => {
  const cacheKey = JSON.stringify(filters)
  const { year } = await getCurrentEdition()

  return cachedQuery(
    async () => {
      const deptValues = ["CALVADOS", "EURE", "MANCHE", "ORNE", "SEINE_MARITIME"]
      const catValues = ["ILLUMINATIONS", "EXPOSITIONS", "ANIMATIONS", "VISITES"]

      const [deptCounts, catCounts, passCount, accessibleCount] = await Promise.all([
        Promise.all(
          deptValues.map(async (d) =>
            prisma.event.count({
              where: await buildFilterWhere(filters, { key: "dept", value: d }),
            })
          )
        ),
        Promise.all(
          catValues.map(async (c) =>
            prisma.event.count({
              where: await buildFilterWhere(filters, { key: "category", value: c }),
            })
          )
        ),
        prisma.event.count({
          where: {
            ...(await buildFilterWhere({ ...filters, passPatrimoine: false })),
            passPatrimoineUrl: { not: null },
          },
        }),
        prisma.event.count({
          where: {
            ...(await buildFilterWhere({ ...filters, accessible: false })),
            accessible: true,
          },
        }),
      ])

      const departments: Record<string, number> = {}
      const categories: Record<string, number> = {}
      deptValues.forEach((d, i) => {
        departments[d] = deptCounts[i]
      })
      catValues.forEach((c, i) => {
        categories[c] = catCounts[i]
      })

      return { departments, categories, passPatrimoine: passCount, accessible: accessibleCount }
    },
    ["filter-counts", cacheKey, String(year)],
    { revalidate: 300, tags: ["events"] }
  )()
}
