"use server"

import { after } from "next/server"
import { expirePublicData, revalidatePublic } from "@/lib/revalidate-public"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/rbac"
import {
  canEditDepartment,
  eventScopeWhere,
  isOutOfScope,
  OUT_OF_SCOPE_MESSAGE,
  requireEventsInScope,
  withEventScope,
} from "@/lib/department-scope"
import { fillEventAlts } from "@/lib/images/auto-alt"
import { reviewEventSpelling } from "@/lib/quality/spelling-review"
import { refreshEventQualitySafely } from "@/lib/quality/store"
import {
  markHumanAction,
  planEditorSave,
  settleEditorValue,
  TRACKED_SELECT,
} from "@/lib/tourinsoft/changes"
import { eventSchema, type EventFormData } from "@/lib/schemas/event"
import { planFalcSave } from "@/lib/events/falc"
import { searchEventIds } from "@/lib/search"
import type { AdminEventListItem } from "@/lib/types/admin"
import {
  eventListOrderBy,
  eventListWhere,
  parisToday,
  publishBlocker,
  type EventListParams,
} from "@/lib/admin/event-list"
import type { Category, Department, PricingType } from "@prisma/client"

export type EventActionResult = {
  success: boolean
  message: string
  errors?: Record<string, string[]>
  eventId?: string
}

type GetAdminEventsParams = EventListParams & { limit?: number }

type GetAdminEventsResult = {
  items: AdminEventListItem[]
  total: number
  page: number
  totalPages: number
}

export const getAdminEvents = async ({
  limit = 25,
  ...params
}: GetAdminEventsParams = {}): Promise<GetAdminEventsResult> => {
  const user = await requireRole("EDITOR")

  const page = params.page ?? 1
  const searchIds = params.search ? await searchEventIds(params.search) : undefined
  const where = withEventScope(user, eventListWhere(params, parisToday(), searchIds))

  const total = await prisma.event.count({ where })
  const totalPages = Math.ceil(total / limit)

  const items = await prisma.event.findMany({
    where,
    orderBy: eventListOrderBy(params.sort),
    skip: (page - 1) * limit,
    take: limit,
    select: {
      id: true,
      titleFr: true,
      slug: true,
      city: true,
      department: true,
      category: true,
      dateStart: true,
      featured: true,
      published: true,
      publishedAt: true,
      unpublishedAt: true,
      accessible: true,
      tourinsoftId: true,
      tourinsoftUpdatedAt: true,
    },
  })

  return { items, total, page, totalPages }
}

export const getAdminEventById = async (id: string) => {
  const user = await requireRole("EDITOR")
  return prisma.event.findFirst({
    where: { id, ...eventScopeWhere(user) },
    include: { themes: { select: { id: true } } },
  })
}

// An event shows on many cached pages (map, themes, neighbours): expire its data
// tag as well as the pages that obviously list it.
const revalidateEvents = (slugs: string[]) => {
  expirePublicData("events")
  revalidatePublic("/evenements", ...slugs.map((slug) => `/evenement/${slug}`), "/")
}

export const createEvent = async (formData: FormData): Promise<EventActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    const raw = extractFormData(formData)
    const result = eventSchema.safeParse(raw)

    if (!result.success) {
      return {
        success: false,
        message: "Veuillez corriger les erreurs dans le formulaire.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      }
    }

    if (!canEditDepartment(user, result.data.department as Department)) {
      return {
        success: false,
        message: OUT_OF_SCOPE_MESSAGE,
        errors: { department: ["Choisissez l'un de vos départements."] },
      }
    }

    const data = result.data

    // Check slug uniqueness
    const existing = await prisma.event.findUnique({ where: { slug: data.slug } })
    if (existing) {
      return {
        success: false,
        message: "Cette adresse est déjà utilisée par un autre événement.",
        errors: { slug: ["Cette adresse est déjà utilisée"] },
      }
    }

    const event = await prisma.event.create({
      data: {
        titleFr: data.titleFr,
        titleEn: data.titleEn || null,
        slug: data.slug,
        descriptionFr: data.descriptionFr,
        descriptionEn: data.descriptionEn || null,
        ...falcData(data, null),
        location: data.location,
        city: data.city,
        postalCode: data.postalCode,
        department: data.department as Department,
        category: data.category as Category,
        dateStart: new Date(data.dateStart),
        dateEnd: data.dateEnd ? new Date(data.dateEnd) : null,
        timeStart: data.timeStart || null,
        timeEnd: data.timeEnd || null,
        pricingFr: data.pricingFr || null,
        pricingEn: data.pricingEn || null,
        pricingType: data.pricingType ?? "UNKNOWN",
        pricingTypeSetByEditor: data.pricingType !== undefined && data.pricingType !== "UNKNOWN",
        childrenPricingType: data.childrenPricingType ?? "UNKNOWN",
        childrenPricingTypeSetByEditor:
          data.childrenPricingType !== undefined && data.childrenPricingType !== "UNKNOWN",
        organizer: data.organizer || null,
        email: data.email || null,
        phone: data.phone || null,
        website: data.website || null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        coverImage: data.coverImage || null,
        coverImageAltFr: data.coverImageAltFr?.trim() || null,
        coverImageAltEn: data.coverImageAltEn?.trim() || null,
        coverImageAltByAi: altByAi(formData, data),
        featured: data.featured,
        accessible: data.accessible,
        published: data.published,
        publishedAt: data.published ? new Date() : null,
        humanActionAt: new Date(),
        ...(data.themeIds?.length
          ? { themes: { connect: data.themeIds.map((themeId) => ({ id: themeId })) } }
          : {}),
        ...fundraisingData(data),
        ...(data.historyUrl === undefined ? {} : { historyUrl: data.historyUrl || null }),
        ...(data.passPatrimoineUrl === undefined
          ? {}
          : { passPatrimoineUrl: data.passPatrimoineUrl || null }),
      },
    })

    revalidateEvents([event.slug])
    await refreshEventQualitySafely(event.id)
    describeCoverLater(event.id, data, user.id)
    reviewSpellingLater(event.id, user.id)

    return {
      success: true,
      message: "Événement créé avec succès.",
      eventId: event.id,
    }
  } catch (error) {
    if (isOutOfScope(error)) return { success: false, message: OUT_OF_SCOPE_MESSAGE }
    return {
      success: false,
      message: "Une erreur est survenue lors de la création de l'événement.",
    }
  }
}

export const updateEvent = async (id: string, formData: FormData): Promise<EventActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    const raw = extractFormData(formData)
    const result = eventSchema.safeParse(raw)

    if (!result.success) {
      return {
        success: false,
        message: "Veuillez corriger les erreurs dans le formulaire.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      }
    }

    await requireEventsInScope(user, [id])

    if (!canEditDepartment(user, result.data.department as Department)) {
      return {
        success: false,
        message: OUT_OF_SCOPE_MESSAGE,
        errors: { department: ["Choisissez l'un de vos départements."] },
      }
    }

    const data = result.data

    // Check slug uniqueness (exclude current event)
    const existing = await prisma.event.findFirst({
      where: { slug: data.slug, id: { not: id } },
    })
    if (existing) {
      return {
        success: false,
        message: "Cette adresse est déjà utilisée par un autre événement.",
        errors: { slug: ["Cette adresse est déjà utilisée"] },
      }
    }

    // Check if publishing state changed
    const current = await prisma.event.findUnique({
      where: { id },
      select: {
        published: true,
        coverImage: true,
        descriptionFalc: true,
        descriptionFalcSourceHash: true,
        ...TRACKED_SELECT,
      },
    })
    const isPublishing = !current?.published && data.published
    const isUnpublishing = current?.published && !data.published

    const pricingType = pricingTypeUpdate(data.pricingType, current)
    const childrenPricingType = childrenPricingTypeUpdate(data.childrenPricingType, current)
    // Fields the editor changed stop following Tourinsoft (lib/tourinsoft/tracked-fields).
    const edits = current
      ? await planEditorSave({
          eventId: id,
          current,
          next: {
            titleFr: data.titleFr,
            descriptionFr: data.descriptionFr,
            location: data.location,
            city: data.city,
            postalCode: data.postalCode,
            department: data.department,
            category: data.category as Category,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            dateStart: new Date(data.dateStart),
            dateEnd: data.dateEnd ? new Date(data.dateEnd) : null,
            timeStart: data.timeStart || null,
            timeEnd: data.timeEnd || null,
            pricingFr: data.pricingFr || null,
            pricingType: pricingType.pricingType ?? current.pricingType,
            childrenPricingType:
              childrenPricingType.childrenPricingType ?? current.childrenPricingType,
            // Not in the form: amounts and photos only change through Tourinsoft.
            childrenPriceMin: current.childrenPriceMin,
            childrenPriceMax: current.childrenPriceMax,
            organizer: data.organizer || null,
            email: data.email || null,
            phone: data.phone || null,
            website: data.website || null,
            photos: current.photos,
          },
          submittedDays: { dateStart: data.dateStart, dateEnd: data.dateEnd ?? "" },
        })
      : null

    const event = await prisma.event.update({
      where: { id },
      data: {
        titleFr: data.titleFr,
        titleEn: data.titleEn || null,
        slug: data.slug,
        descriptionFr: data.descriptionFr,
        descriptionEn: data.descriptionEn || null,
        ...falcData(data, current),
        location: data.location,
        city: data.city,
        postalCode: data.postalCode,
        department: data.department as Department,
        category: data.category as Category,
        dateStart: new Date(data.dateStart),
        dateEnd: data.dateEnd ? new Date(data.dateEnd) : null,
        timeStart: data.timeStart || null,
        timeEnd: data.timeEnd || null,
        pricingFr: data.pricingFr || null,
        pricingEn: data.pricingEn || null,
        ...pricingType,
        ...childrenPricingType,
        ...(edits ? { editorEditedFields: edits.editorEditedFields } : {}),
        // From now on Tourinsoft updates wait for an editor's choice.
        ...(current?.humanActionAt ? {} : { humanActionAt: new Date() }),
        organizer: data.organizer || null,
        email: data.email || null,
        phone: data.phone || null,
        website: data.website || null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        coverImage: data.coverImage || null,
        coverImageAltFr: data.coverImageAltFr?.trim() || null,
        coverImageAltEn: data.coverImageAltEn?.trim() || null,
        coverImageAltByAi: altByAi(formData, data),
        // A new cover or a written alt is a fresh start for the automatic description.
        ...(data.coverImageAltFr?.trim() || (data.coverImage || null) !== current?.coverImage
          ? { coverImageAltFailedAt: null }
          : {}),
        featured: data.featured,
        accessible: data.accessible,
        published: data.published,
        ...(isPublishing ? { publishedAt: new Date(), unpublishedAt: null } : {}),
        ...(isUnpublishing ? { unpublishedAt: new Date() } : {}),
        ...(data.themeIds
          ? { themes: { set: data.themeIds.map((themeId) => ({ id: themeId })) } }
          : {}),
        ...fundraisingData(data),
        ...(data.historyUrl === undefined ? {} : { historyUrl: data.historyUrl || null }),
        ...(data.passPatrimoineUrl === undefined
          ? {}
          : { passPatrimoineUrl: data.passPatrimoineUrl || null }),
      },
    })

    await edits?.commit(user)
    revalidateEvents([event.slug])
    await refreshEventQualitySafely(event.id)
    describeCoverLater(event.id, data, user.id)
    reviewSpellingLater(event.id, user.id)

    return {
      success: true,
      message: "Événement mis à jour avec succès.",
      eventId: event.id,
    }
  } catch (error) {
    if (isOutOfScope(error)) return { success: false, message: OUT_OF_SCOPE_MESSAGE }
    return {
      success: false,
      message: "Une erreur est survenue lors de la mise à jour de l'événement.",
    }
  }
}

const falcData = (data: EventFormData, current: Parameters<typeof planFalcSave>[0]["current"]) =>
  planFalcSave({
    submitted: data.descriptionFalc,
    upToDate: data.descriptionFalcUpToDate,
    descriptionFr: data.descriptionFr,
    current,
  })

// The form marks a text the AI wrote and the editor left as is.
const altByAi = (formData: FormData, data: EventFormData) =>
  formData.get("coverImageAltByAi") === "true" && Boolean(data.coverImageAltFr?.trim())

// The form describes a new cover itself; this catches a save made before it
// answered, and records the failure that makes the missing-alt issue show.
const describeCoverLater = (eventId: string, data: EventFormData, userId: string) => {
  if (!data.coverImage || data.coverImageAltFr?.trim()) return
  after(async () => {
    try {
      await fillEventAlts(eventId, { userId })
    } catch (error) {
      console.error(`Automatic alt text of event ${eventId} failed:`, error)
    }
  })
}

// The AI proofreads what the editor validated; its correction only becomes a
// TEXT_SPELLING issue, applied when the editor clicks.
const reviewSpellingLater = (eventId: string, userId: string) =>
  after(async () => {
    try {
      await reviewEventSpelling(eventId, { userId })
    } catch (error) {
      console.error(`Spelling review of event ${eventId} failed:`, error)
    }
  })

// Changing the pricing type in the admin is an explicit editor choice: lock it so
// the Tourinsoft sync stops overwriting it. Saving the form unchanged keeps the lock as is.
const pricingTypeUpdate = (
  pricingType: PricingType | undefined,
  current: { pricingType: PricingType } | null
) =>
  pricingType === undefined || pricingType === current?.pricingType
    ? {}
    : { pricingType, pricingTypeSetByEditor: true }

const childrenPricingTypeUpdate = (
  childrenPricingType: PricingType | undefined,
  current: { childrenPricingType: PricingType } | null
) =>
  childrenPricingType === undefined || childrenPricingType === current?.childrenPricingType
    ? {}
    : { childrenPricingType, childrenPricingTypeSetByEditor: true }

// The bulk action sets a known price only: "unknown" is the state it fixes.
const BULK_PRICING_TYPES: readonly PricingType[] = ["FREE", "PAID"]
const MAX_BULK_PRICING = 200

/**
 * "Définir le tarif" on a selection, without AI: same lock as choosing it in the
 * form, so the Tourinsoft sync never overwrites it, and an editor action for the
 * moderation rule.
 */
export const setEventsPricingType = async (
  ids: string[],
  pricingType: PricingType
): Promise<EventActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!Array.isArray(ids) || !ids.length) {
      return { success: false, message: "Aucun événement sélectionné." }
    }
    if (ids.length > MAX_BULK_PRICING) {
      return {
        success: false,
        message: `Sélectionnez au plus ${MAX_BULK_PRICING} événements à la fois.`,
      }
    }
    if (!BULK_PRICING_TYPES.includes(pricingType)) {
      return { success: false, message: "Choisissez « Gratuit » ou « Payant »." }
    }
    await requireEventsInScope(user, ids)

    const events = await prisma.event.findMany({
      where: { id: { in: ids } },
      select: { id: true, slug: true, published: true },
    })
    const eventIds = events.map((event) => event.id)
    const { count } = await prisma.event.updateMany({
      where: { id: { in: eventIds } },
      data: { pricingType, pricingTypeSetByEditor: true },
    })
    await settleEditorValue(eventIds, "pricingType", pricingType, user)
    await markHumanAction(eventIds)
    for (const id of eventIds) await refreshEventQualitySafely(id)
    revalidateEvents(events.filter((event) => event.published).map((event) => event.slug))

    const label = pricingType === "FREE" ? "« Gratuit »" : "« Payant »"
    return {
      success: true,
      message: `Tarif ${label} défini sur ${plural(count, "événement", "événements")}.`,
    }
  } catch (error) {
    if (isOutOfScope(error)) return { success: false, message: OUT_OF_SCOPE_MESSAGE }
    return { success: false, message: "Une erreur est survenue lors de la mise à jour du tarif." }
  }
}

// Events are never deleted, only unpublished: the row, its URL history and the
// Tourinsoft link stay, so the sync cannot recreate it and editors can undo.
export const unpublishEvents = async (ids: string[]): Promise<EventActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!ids.length) {
      return { success: false, message: "Aucun événement sélectionné." }
    }
    await requireEventsInScope(user, ids)

    const events = await prisma.event.findMany({
      where: { id: { in: ids }, published: true },
      select: { id: true, slug: true },
    })
    const { count } = await prisma.event.updateMany({
      where: { id: { in: events.map((event) => event.id) }, published: true },
      data: { published: false, unpublishedAt: new Date() },
    })
    // Events already offline are left alone: nothing was done to them.
    await markHumanAction(events.map((event) => event.id))

    revalidateEvents(events.map((event) => event.slug))

    return {
      success: true,
      message: count > 1 ? `${count} événements dépubliés.` : `${count} événement dépublié.`,
    }
  } catch (error) {
    if (isOutOfScope(error)) return { success: false, message: OUT_OF_SCOPE_MESSAGE }
    return {
      success: false,
      message: "Une erreur est survenue lors de la dépublication.",
    }
  }
}

const extractFormData = (formData: FormData) => ({
  titleFr: (formData.get("titleFr") as string) ?? "",
  titleEn: (formData.get("titleEn") as string) ?? "",
  slug: (formData.get("slug") as string) ?? "",
  descriptionFr: (formData.get("descriptionFr") as string) ?? "",
  descriptionEn: (formData.get("descriptionEn") as string) ?? "",
  ...(formData.has("descriptionFalc")
    ? {
        descriptionFalc: String(formData.get("descriptionFalc")),
        descriptionFalcUpToDate: formData.get("descriptionFalcUpToDate") === "true",
      }
    : {}),
  location: (formData.get("location") as string) ?? "",
  city: (formData.get("city") as string) ?? "",
  postalCode: (formData.get("postalCode") as string) ?? "",
  department: (formData.get("department") as string) ?? "",
  category: (formData.get("category") as string) ?? "",
  dateStart: (formData.get("dateStart") as string) ?? "",
  dateEnd: (formData.get("dateEnd") as string) ?? "",
  timeStart: (formData.get("timeStart") as string) ?? "",
  timeEnd: (formData.get("timeEnd") as string) ?? "",
  pricingFr: (formData.get("pricingFr") as string) ?? "",
  pricingEn: (formData.get("pricingEn") as string) ?? "",
  ...(formData.has("pricingType") ? { pricingType: String(formData.get("pricingType")) } : {}),
  ...(formData.has("childrenPricingType")
    ? { childrenPricingType: String(formData.get("childrenPricingType")) }
    : {}),
  organizer: (formData.get("organizer") as string) ?? "",
  email: (formData.get("email") as string) ?? "",
  phone: (formData.get("phone") as string) ?? "",
  website: (formData.get("website") as string) ?? "",
  latitude: (formData.get("latitude") as string) ?? "",
  longitude: (formData.get("longitude") as string) ?? "",
  coverImage: (formData.get("coverImage") as string) ?? "",
  coverImageAltFr: (formData.get("coverImageAltFr") as string) ?? "",
  coverImageAltEn: (formData.get("coverImageAltEn") as string) ?? "",
  featured: formData.get("featured") === "true",
  accessible: formData.get("accessible") === "true",
  published: formData.get("published") !== "false",
  // Comma-separated ids; absent means the form has no theme picker.
  themeIds: formData.has("themeIds")
    ? String(formData.get("themeIds")).split(",").filter(Boolean)
    : undefined,
  ...(formData.has("historyUrl") ? { historyUrl: String(formData.get("historyUrl")) } : {}),
  ...(formData.has("passPatrimoineUrl")
    ? { passPatrimoineUrl: String(formData.get("passPatrimoineUrl")) }
    : {}),
  // Absent means the form has no collect section: the attached collect is kept.
  ...(formData.has("fundraisingUrl")
    ? {
        fundraisingUrl: String(formData.get("fundraisingUrl")),
        fundraisingTitle: String(formData.get("fundraisingTitle") ?? ""),
        fundraisingImage: String(formData.get("fundraisingImage") ?? ""),
      }
    : {}),
})

/** Clearing the link clears its title and image: they only describe the link. */
const fundraisingData = (data: EventFormData) => {
  if (data.fundraisingUrl === undefined) return {}
  const url = data.fundraisingUrl || null
  return {
    fundraisingUrl: url,
    fundraisingTitle: url ? data.fundraisingTitle || null : null,
    fundraisingImage: url ? data.fundraisingImage || null : null,
  }
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

/**
 * Bulk publish skips the AI review but never the RGAA alt rule: blocked drafts
 * stay unpublished and are named in the message.
 */
export const publishEvents = async (ids: string[]): Promise<EventActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!ids.length) return { success: false, message: "Aucun événement sélectionné." }
    await requireEventsInScope(user, ids)

    const drafts = await prisma.event.findMany({
      where: { id: { in: ids }, published: false },
      select: {
        id: true,
        slug: true,
        titleFr: true,
        coverImage: true,
        coverImageAltFr: true,
        descriptionFr: true,
        descriptionEn: true,
      },
    })
    const blocked = drafts.flatMap((event) => {
      const reason = publishBlocker(event)
      return reason ? [`${event.titleFr} (${reason})`] : []
    })
    const ready = drafts.filter((event) => !publishBlocker(event))
    const skipped = blocked.length ? ` Non publié(s) : ${blocked.join(", ")}.` : ""

    if (!ready.length) {
      return { success: false, message: `Aucun événement publié.${skipped}` }
    }

    const { count } = await prisma.event.updateMany({
      where: { id: { in: ready.map((event) => event.id) }, published: false },
      data: { published: true, publishedAt: new Date(), unpublishedAt: null },
    })
    await markHumanAction(ready.map((event) => event.id))
    revalidateEvents(ready.map((event) => event.slug))

    return {
      success: true,
      message: `${plural(count, "événement publié", "événements publiés")}.${skipped}`,
    }
  } catch (error) {
    if (isOutOfScope(error)) return { success: false, message: OUT_OF_SCOPE_MESSAGE }
    return { success: false, message: "Une erreur est survenue lors de la publication." }
  }
}

export const setEventsFeatured = async (
  ids: string[],
  featured: boolean
): Promise<EventActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!ids.length) return { success: false, message: "Aucun événement sélectionné." }
    await requireEventsInScope(user, ids)

    const events = await prisma.event.findMany({
      where: { id: { in: ids }, featured: !featured },
      select: { id: true, slug: true },
    })
    const changedIds = events.map((event) => event.id)
    const { count } = await prisma.event.updateMany({
      where: { id: { in: changedIds } },
      data: { featured },
    })
    await markHumanAction(changedIds)
    revalidateEvents(events.map((event) => event.slug))

    return {
      success: true,
      message: featured
        ? `${plural(count, "événement mis", "événements mis")} à la une.`
        : `${plural(count, "événement retiré", "événements retirés")} de la une.`,
    }
  } catch (error) {
    if (isOutOfScope(error)) return { success: false, message: OUT_OF_SCOPE_MESSAGE }
    return { success: false, message: "Une erreur est survenue lors de la mise à jour." }
  }
}
