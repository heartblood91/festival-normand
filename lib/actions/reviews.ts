"use server"

import { revalidatePath } from "next/cache"
import type { Department, Prisma, ReviewDecider, ReviewStatus } from "@prisma/client"
import { withEvent } from "@/lib/events/with-event"
import { prisma } from "@/lib/prisma"
import { requireRole, type AuthenticatedUser } from "@/lib/rbac"
import {
  actionErrorMessage,
  relatedEventScopeWhere,
  requireRowsInScope,
  scopedDepartmentFilter,
} from "@/lib/department-scope"
import { expirePublicData, revalidatePublic } from "@/lib/revalidate-public"
import { isAiConfigured } from "@/lib/ai/client"
import { adviseOnReview } from "@/lib/reviews/advise"
import { parisDayRange } from "@/lib/reviews/dates"

export type ReviewActionResult = { success: boolean; message: string }

export type ReviewFilter = "PENDING" | "APPROVED" | "REJECTED"

export type ReviewFilters = {
  status: ReviewFilter | "ALL"
  decidedBy?: ReviewDecider
  q?: string
  eventId?: string
  department?: Department
  /** yyyy-mm-dd, Paris days, both included. */
  from?: string
  to?: string
  page: number
}

const REVIEW_STATUSES: ReviewFilter[] = ["PENDING", "APPROVED", "REJECTED"]
const DECIDERS: ReviewDecider[] = ["AI", "EDITOR"]
const PAGE_SIZE = 50
const MAX_BULK = 200
const MAX_QUERY = 100

const REVIEW_SELECT = {
  id: true,
  authorName: true,
  rating: true,
  comment: true,
  locale: true,
  status: true,
  aiVerdict: true,
  aiReason: true,
  aiConfidence: true,
  aiCategory: true,
  aiModel: true,
  aiAdvisedAt: true,
  decidedBy: true,
  decidedByName: true,
  moderatedAt: true,
  createdAt: true,
  event: { select: { id: true, titleFr: true, slug: true, department: true } },
} satisfies Prisma.EventReviewSelect

/** Every filter but the status, so each status tab shows its own total. */
const filtersWhere = (
  filters: Omit<ReviewFilters, "status" | "page">,
  user: AuthenticatedUser
): Prisma.EventReviewWhereInput => {
  const and: Prisma.EventReviewWhereInput[] = []
  const event = scopedDepartmentFilter(user, filters.department)
  if (Object.keys(event).length) and.push({ event })
  if (filters.decidedBy && DECIDERS.includes(filters.decidedBy)) {
    and.push({ decidedBy: filters.decidedBy })
  }
  if (typeof filters.eventId === "string" && filters.eventId) {
    and.push({ eventId: filters.eventId })
  }
  const q = typeof filters.q === "string" ? filters.q.trim().slice(0, MAX_QUERY) : ""
  if (q) {
    and.push({
      OR: [
        { comment: { contains: q, mode: "insensitive" } },
        { authorName: { contains: q, mode: "insensitive" } },
        { event: { titleFr: { contains: q, mode: "insensitive" } } },
      ],
    })
  }
  const range = parisDayRange(filters.from, filters.to)
  if (range) and.push({ createdAt: range })
  return and.length ? { AND: and } : {}
}

export const getAdminReviews = async (filters: ReviewFilters) => {
  const user = await requireRole("EDITOR")
  const base = filtersWhere(filters, user)
  const status = REVIEW_STATUSES.includes(filters.status as ReviewFilter)
    ? (filters.status as ReviewFilter)
    : null
  const where: Prisma.EventReviewWhereInput = status ? { ...base, status } : base
  const page = Math.max(1, Math.floor(filters.page) || 1)
  const [reviews, counts, event] = await Promise.all([
    prisma.eventReview.findMany({
      where,
      // Oldest first while pending (a queue), newest first once decided.
      orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: REVIEW_SELECT,
    }),
    prisma.eventReview.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
    filters.eventId
      ? prisma.event.findFirst({
          where: { id: filters.eventId, ...scopedDepartmentFilter(user, undefined) },
          select: { id: true, titleFr: true },
        })
      : null,
  ])
  const totals = Object.fromEntries(REVIEW_STATUSES.map((s) => [s, 0])) as Record<
    ReviewFilter,
    number
  >
  for (const row of counts) totals[row.status] = row._count._all
  const total = status ? totals[status] : REVIEW_STATUSES.reduce((sum, s) => sum + totals[s], 0)
  return {
    reviews: withEvent(reviews),
    totals,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    event,
    aiConfigured: isAiConfigured(),
  }
}

export type AdminReviews = Awaited<ReturnType<typeof getAdminReviews>>
export type AdminReview = AdminReviews["reviews"][number]

/** Pending reviews the editor can moderate (sidebar and "À traiter"). */
export const countPendingReviews = async () => {
  const user = await requireRole("EDITOR")
  return prisma.eventReview.count({ where: { status: "PENDING", ...relatedEventScopeWhere(user) } })
}

const isIdList = (ids: unknown): ids is string[] =>
  Array.isArray(ids) &&
  ids.length > 0 &&
  ids.length <= MAX_BULK &&
  ids.every((id) => typeof id === "string")

const requireReviewsInScope = (user: AuthenticatedUser, ids: string[]) =>
  requireRowsInScope(user, (outside) =>
    prisma.eventReview.count({ where: { id: { in: ids }, event: outside } })
  )

const revalidateReviews = (slugs: string[]) => {
  expirePublicData("reviews")
  if (slugs.length) revalidatePublic(...[...new Set(slugs)].map((slug) => `/evenement/${slug}`))
  revalidatePath("/[locale]/admin/reviews", "page")
  revalidatePath("/[locale]/admin", "layout")
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

const STATUS_MESSAGES: Record<ReviewFilter, [string, string, string]> = {
  APPROVED: ["Avis publié.", "avis publié", "avis publiés"],
  REJECTED: ["Avis refusé.", "avis refusé", "avis refusés"],
  PENDING: ["Avis remis en attente.", "avis remis en attente", "avis remis en attente"],
}

/**
 * An editor's decision, which overrides the AI's. Back to pending clears the
 * decision so the review waits again.
 */
export const setReviewsStatus = async (
  ids: string[],
  status: ReviewStatus
): Promise<ReviewActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!REVIEW_STATUSES.includes(status)) return { success: false, message: "Statut invalide." }
    if (!isIdList(ids)) return { success: false, message: "Aucun avis sélectionné." }
    await requireReviewsInScope(user, ids)
    const reviews = await prisma.eventReview.findMany({
      where: { id: { in: ids } },
      select: { event: { select: { slug: true } } },
    })
    const pending = status === "PENDING"
    const { count } = await prisma.eventReview.updateMany({
      where: { id: { in: ids } },
      data: {
        status,
        moderatedAt: pending ? null : new Date(),
        decidedBy: pending ? null : "EDITOR",
        decidedById: pending ? null : user.id,
        decidedByName: pending ? null : user.name,
      },
    })
    if (!count) return { success: false, message: "Ces avis n'existent plus." }
    revalidateReviews(reviews.map((review) => review.event.slug))
    const [single, one, many] = STATUS_MESSAGES[status]
    return { success: true, message: ids.length === 1 ? single : `${plural(count, one, many)}.` }
  } catch (error) {
    return { success: false, message: actionErrorMessage(error) }
  }
}

export const setReviewStatus = async (id: string, status: ReviewStatus) =>
  setReviewsStatus([id], status)

/** The editor agrees with the AI: the decision stays, now in the editor's name. */
export const confirmAiDecisions = async (ids: string[]): Promise<ReviewActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (!isIdList(ids)) return { success: false, message: "Aucun avis sélectionné." }
    await requireReviewsInScope(user, ids)
    const { count } = await prisma.eventReview.updateMany({
      where: { id: { in: ids }, decidedBy: "AI", status: { not: "PENDING" } },
      data: {
        decidedBy: "EDITOR",
        decidedById: user.id,
        decidedByName: user.name,
        moderatedAt: new Date(),
      },
    })
    revalidatePath("/[locale]/admin/reviews", "page")
    return count
      ? {
          success: true,
          message: `${plural(count, "décision de l'IA confirmée", "décisions de l'IA confirmées")}.`,
        }
      : { success: false, message: "Aucune décision de l'IA à confirmer dans la sélection." }
  } catch (error) {
    return { success: false, message: actionErrorMessage(error) }
  }
}

export const deleteReview = async (id: string): Promise<ReviewActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (typeof id !== "string") return { success: false, message: "Avis introuvable." }
    await requireReviewsInScope(user, [id])
    const review = await prisma.eventReview.delete({
      where: { id },
      select: { event: { select: { slug: true } } },
    })
    revalidateReviews([review.event.slug])
    return { success: true, message: "Avis supprimé." }
  } catch (error) {
    return { success: false, message: actionErrorMessage(error) }
  }
}

/** Asks the model again, e.g. for reviews sent while the AI was off. Advice only. */
export const requestReviewAdvice = async (id: string): Promise<ReviewActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    if (typeof id !== "string") return { success: false, message: "Avis introuvable." }
    await requireReviewsInScope(user, [id])
    if (!isAiConfigured()) {
      return { success: false, message: "L'IA n'est pas disponible pour le moment." }
    }
    const outcome = await adviseOnReview(id)
    revalidatePath("/[locale]/admin/reviews", "page")
    return outcome === "failed"
      ? { success: false, message: "L'IA n'a pas pu analyser cet avis. Réessayez plus tard." }
      : { success: true, message: "Avis de l'IA mis à jour." }
  } catch (error) {
    return { success: false, message: actionErrorMessage(error) }
  }
}
