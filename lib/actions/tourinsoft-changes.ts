"use server"

import { revalidatePath } from "next/cache"
import type { Department, Prisma } from "@prisma/client"
import { withEvent } from "@/lib/events/with-event"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/rbac"
import {
  actionErrorMessage,
  relatedEventScopeWhere,
  requireRowsInScope,
  scopedDepartmentFilter,
} from "@/lib/department-scope"
import { expirePublicData, revalidatePublic } from "@/lib/revalidate-public"
import { refreshEventQuality } from "@/lib/quality/store"
import { resolveTourinsoftChanges, type ChangeDecision } from "@/lib/tourinsoft/changes"
import { isTrackedField, TRACKED_FIELDS } from "@/lib/tourinsoft/tracked-fields"

export type TourinsoftChangeResult = { success: boolean; message: string }

const PAGE_SIZE = 50
// One request cannot resolve more than a page or two.
const MAX_BULK = 200

const CHANGE_SELECT = {
  id: true,
  field: true,
  previousValue: true,
  editorValue: true,
  upstreamValue: true,
  detectedAt: true,
} satisfies Prisma.TourinsoftChangeSelect

const fieldOrder = (field: string) => TRACKED_FIELDS.indexOf(field as never)

export const getEventTourinsoftChanges = async (eventId: string) => {
  const user = await requireRole("EDITOR")
  const changes = await prisma.tourinsoftChange.findMany({
    where: { eventId, status: "PENDING", ...relatedEventScopeWhere(user) },
    select: CHANGE_SELECT,
  })
  return changes.sort((a, b) => fieldOrder(a.field) - fieldOrder(b.field))
}

export type EventTourinsoftChange = Awaited<ReturnType<typeof getEventTourinsoftChanges>>[number]

export type TourinsoftChangeFilters = {
  field?: string
  department?: Department
  page: number
}

export const countPendingTourinsoftChanges = async () => {
  const user = await requireRole("EDITOR")
  return prisma.tourinsoftChange.count({
    where: { status: "PENDING", ...relatedEventScopeWhere(user) },
  })
}

export const getTourinsoftChangesOverview = async (filters: TourinsoftChangeFilters) => {
  const user = await requireRole("EDITOR")
  const event = scopedDepartmentFilter(user, filters.department)
  // The per-field counts ignore the field filter, so each option shows its own total.
  const scope: Prisma.TourinsoftChangeWhereInput = {
    status: "PENDING",
    ...(Object.keys(event).length ? { event } : {}),
  }
  const where: Prisma.TourinsoftChangeWhereInput = {
    ...scope,
    ...(filters.field ? { field: filters.field } : {}),
  }
  const [total, changes, byField, events] = await Promise.all([
    prisma.tourinsoftChange.count({ where }),
    prisma.tourinsoftChange.findMany({
      where,
      orderBy: [{ detectedAt: "desc" }, { event: { titleFr: "asc" } }, { field: "asc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        ...CHANGE_SELECT,
        event: {
          select: { id: true, titleFr: true, city: true, department: true, published: true },
        },
      },
    }),
    prisma.tourinsoftChange.groupBy({ by: ["field"], where: scope, _count: { _all: true } }),
    prisma.tourinsoftChange.findMany({ where, distinct: ["eventId"], select: { eventId: true } }),
  ])
  return {
    changes: withEvent(changes),
    total,
    page: filters.page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    eventCount: events.length,
    fieldTotals: Object.fromEntries(
      byField.filter((row) => isTrackedField(row.field)).map((row) => [row.field, row._count._all])
    ) as Record<string, number>,
  }
}

export type TourinsoftChangesOverview = Awaited<ReturnType<typeof getTourinsoftChangesOverview>>
export type TourinsoftChangesOverviewItem = TourinsoftChangesOverview["changes"][number]

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

/**
 * "accept" writes the Tourinsoft value; "keep" leaves the editor's value until
 * Tourinsoft changes the field once more. Either way the next change waits too.
 */
export const resolveTourinsoftChangesAction = async (
  ids: string[],
  decision: ChangeDecision
): Promise<TourinsoftChangeResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.length > MAX_BULK ||
      !ids.every((id) => typeof id === "string")
    ) {
      return { success: false, message: "Aucune modification sélectionnée." }
    }
    if (decision !== "accept" && decision !== "keep") {
      return { success: false, message: "Choix inconnu." }
    }
    await requireRowsInScope(user, (outside) =>
      prisma.tourinsoftChange.count({ where: { id: { in: ids }, event: outside } })
    )
    const { count, failed, events } = await resolveTourinsoftChanges(ids, decision, {
      id: user.id,
      name: user.name,
    })
    const slugs: string[] = []
    for (const [eventId, event] of events) {
      if (decision === "accept") await refreshEventQuality(eventId)
      if (event.published) slugs.push(event.slug)
      revalidatePath(`/[locale]/admin/events/${eventId}/edit`, "page")
    }
    if (decision === "accept" && slugs.length) {
      expirePublicData("events")
      revalidatePublic("/evenements", ...slugs.map((slug) => `/evenement/${slug}`), "/")
    }
    revalidatePath("/[locale]/admin/qualite", "page")
    const photosFailed = failed
      ? ` Les photos de ${plural(failed, "fiche", "fiches")} n'ont pas pu être téléchargées depuis Tourinsoft : réessayez plus tard.`
      : ""
    if (!count) {
      return {
        success: false,
        message: photosFailed.trim() || "Ces modifications ont déjà été traitées.",
      }
    }
    return {
      success: true,
      message:
        (decision === "accept"
          ? `${plural(count, "valeur Tourinsoft acceptée", "valeurs Tourinsoft acceptées")}.`
          : `${plural(count, "version en ligne gardée", "versions en ligne gardées")}.`) +
        photosFailed,
    }
  } catch (error) {
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}
