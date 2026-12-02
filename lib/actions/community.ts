"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { markHumanAction } from "@/lib/tourinsoft/changes"
import { requireRole, type AuthenticatedUser } from "@/lib/rbac"
import {
  eventScopeWhere,
  isOutOfScope,
  OUT_OF_SCOPE_MESSAGE,
  requireEventsInScope,
  requireRowsInScope,
} from "@/lib/department-scope"
import { expirePublicData, revalidatePublic } from "@/lib/revalidate-public"
import { associationSchema, type AssociationInput } from "@/lib/schemas/community"
import { fetchPublicPage } from "@/lib/events/fetch-public-page"
import { MAX_SOCIAL_LINKS, extractSocialLinks, normalizeSocialUrl } from "@/lib/events/social-links"

export type CommunityActionResult = {
  success: boolean
  message: string
  errors?: Record<string, string[]>
}

// Small batches keep each bulk request well under the server action timeout.
const BULK_BATCH = 6

export const getEventCommunity = async (eventId: string) => {
  const user = await requireRole("EDITOR")
  const event = await prisma.event.findFirst({
    where: { id: eventId, ...eventScopeWhere(user) },
    select: {
      website: true,
      socialLinks: true,
      socialLinksCheckedAt: true,
      associations: {
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, url: true, logo: true },
      },
    },
  })
  if (!event) return null
  return { ...event, socialLinksCheckedAt: event.socialLinksCheckedAt?.toISOString() ?? null }
}

export type EventCommunity = NonNullable<Awaited<ReturnType<typeof getEventCommunity>>>

const revalidateEvent = async (eventId: string) => {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { slug: true } })
  expirePublicData("events")
  if (event) revalidatePublic(`/evenement/${event.slug}`)
  revalidatePath(`/[locale]/admin/events/${eventId}/edit`, "page")
}

const requireAssociationInScope = (user: AuthenticatedUser, id: string) =>
  requireRowsInScope(user, (outside) =>
    prisma.eventAssociation.count({ where: { id, event: outside } })
  )

const scopeFailure = (error: unknown, message: string): CommunityActionResult => ({
  success: false,
  message: isOutOfScope(error) ? OUT_OF_SCOPE_MESSAGE : message,
})

/** Normalizes the links, drops exact duplicates and sets aside the unusable ones. */
const cleanSocialLinks = (urls: string[]) => {
  const valid: string[] = []
  const invalid: string[] = []
  for (const raw of urls) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const normalized = normalizeSocialUrl(trimmed)
    if (!normalized) invalid.push(trimmed)
    else if (!valid.includes(normalized)) valid.push(normalized)
  }
  return { valid, invalid }
}

export const saveSocialLinks = async (
  eventId: string,
  urls: string[]
): Promise<CommunityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    await requireEventsInScope(user, [eventId])
    if (!Array.isArray(urls) || urls.some((url) => typeof url !== "string")) {
      return { success: false, message: "Liens invalides." }
    }
    const { valid, invalid } = cleanSocialLinks(urls)
    if (invalid.length > 0) {
      return {
        success: false,
        message: "Certains liens ne sont pas des pages de réseaux sociaux reconnues.",
        errors: { socialLinks: invalid.map((url) => `Lien non reconnu : ${url}`) },
      }
    }
    if (valid.length > MAX_SOCIAL_LINKS) {
      return { success: false, message: `${MAX_SOCIAL_LINKS} réseaux au maximum.` }
    }
    await prisma.event.update({ where: { id: eventId }, data: { socialLinks: valid } })
    await markHumanAction(eventId)
    await revalidateEvent(eventId)
    return { success: true, message: "Réseaux sociaux enregistrés." }
  } catch (error) {
    return scopeFailure(error, "Impossible d'enregistrer les réseaux sociaux.")
  }
}

const searchWebsite = async (website: string) => {
  try {
    const page = await fetchPublicPage(website)
    return page ? extractSocialLinks(page.html, page.url) : []
  } catch {
    return []
  }
}

export type SocialSearchResult = CommunityActionResult & { links?: string[] }

/** Looks for social pages on the official website; suggestions are not saved. */
export const findSocialLinks = async (eventId: string): Promise<SocialSearchResult> => {
  try {
    const user = await requireRole("EDITOR")
    await requireEventsInScope(user, [eventId])
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { website: true },
    })
    if (!event) return { success: false, message: "Site introuvable." }
    if (!event.website) {
      return { success: false, message: "Aucun site officiel n'est renseigné pour ce lieu." }
    }
    const links = await searchWebsite(event.website)
    await prisma.event.update({
      where: { id: eventId },
      data: { socialLinksCheckedAt: new Date() },
    })
    return links.length > 0
      ? {
          success: true,
          message: `${links.length} réseau${links.length > 1 ? "x trouvés" : " trouvé"} sur le site officiel. Vérifiez puis enregistrez.`,
          links,
        }
      : { success: true, message: "Aucun réseau social trouvé sur le site officiel.", links: [] }
  } catch (error) {
    return scopeFailure(error, "La recherche a échoué.")
  }
}

export type BulkSocialResult = CommunityActionResult & {
  processed: number
  found: number
  remaining: number
}

// A local editor's batch only visits the sites of their departments.
const bulkCandidatesWhere = (user: AuthenticatedUser) => ({
  website: { not: null },
  socialLinks: { isEmpty: true },
  socialLinksCheckedAt: null,
  ...eventScopeWhere(user),
})

/**
 * Searches a small batch of sites that have an official website, no social
 * page yet and were never searched. The client calls it again while
 * `remaining` is positive. Found pages are saved directly.
 */
export const findMissingSocialLinks = async (): Promise<BulkSocialResult> => {
  try {
    const user = await requireRole("EDITOR")
    const events = await prisma.event.findMany({
      where: bulkCandidatesWhere(user),
      select: { id: true, slug: true, website: true },
      orderBy: { createdAt: "asc" },
      take: BULK_BATCH,
    })
    const results = await Promise.all(
      events.map(async (event) => ({
        event,
        links: event.website ? await searchWebsite(event.website) : [],
      }))
    )
    const checkedAt = new Date()
    await prisma.$transaction(
      results.map(({ event, links }) =>
        prisma.event.update({
          where: { id: event.id },
          data: {
            socialLinksCheckedAt: checkedAt,
            ...(links.length > 0 ? { socialLinks: links } : {}),
          },
        })
      )
    )
    const updated = results.filter(({ links }) => links.length > 0)
    if (updated.length > 0) {
      expirePublicData("events")
      for (const { event } of updated) revalidatePublic(`/evenement/${event.slug}`)
    }
    const remaining = await prisma.event.count({ where: bulkCandidatesWhere(user) })
    return {
      success: true,
      message: `${events.length} site${events.length > 1 ? "s" : ""} analysé${events.length > 1 ? "s" : ""}.`,
      processed: events.length,
      found: updated.length,
      remaining,
    }
  } catch {
    return {
      success: false,
      message: "La recherche groupée a échoué.",
      processed: 0,
      found: 0,
      remaining: 0,
    }
  }
}

export const countMissingSocialLinks = async () => {
  const user = await requireRole("EDITOR")
  return prisma.event.count({ where: bulkCandidatesWhere(user) })
}

const parseAssociation = (input: AssociationInput) => {
  const result = associationSchema.safeParse(input)
  if (!result.success) {
    return {
      error: {
        success: false,
        message: "Veuillez corriger les erreurs du formulaire.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      } satisfies CommunityActionResult,
    }
  }
  return {
    data: {
      name: result.data.name,
      url: result.data.url || null,
      logo: result.data.logo || null,
    },
  }
}

export const addAssociation = async (
  eventId: string,
  input: AssociationInput
): Promise<CommunityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    await requireEventsInScope(user, [eventId])
    const parsed = parseAssociation(input)
    if (parsed.error) return parsed.error
    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } })
    if (!event) return { success: false, message: "Site introuvable." }
    const last = await prisma.eventAssociation.findFirst({
      where: { eventId },
      orderBy: { order: "desc" },
      select: { order: true },
    })
    await prisma.eventAssociation.create({
      data: { ...parsed.data, eventId, order: (last?.order ?? -1) + 1 },
    })
    await markHumanAction(eventId)
    await revalidateEvent(eventId)
    return { success: true, message: "Association ajoutée." }
  } catch (error) {
    return scopeFailure(error, "Impossible d'ajouter l'association.")
  }
}

export const updateAssociation = async (
  id: string,
  input: AssociationInput
): Promise<CommunityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    await requireAssociationInScope(user, id)
    const parsed = parseAssociation(input)
    if (parsed.error) return parsed.error
    const association = await prisma.eventAssociation.update({
      where: { id },
      data: parsed.data,
      select: { eventId: true },
    })
    await markHumanAction(association.eventId)
    await revalidateEvent(association.eventId)
    return { success: true, message: "Association mise à jour." }
  } catch (error) {
    return scopeFailure(error, "Impossible de mettre à jour l'association.")
  }
}

export const deleteAssociation = async (id: string): Promise<CommunityActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    await requireAssociationInScope(user, id)
    const association = await prisma.eventAssociation.delete({
      where: { id },
      select: { eventId: true },
    })
    await markHumanAction(association.eventId)
    await revalidateEvent(association.eventId)
    return { success: true, message: "Association retirée." }
  } catch (error) {
    return scopeFailure(error, "Impossible de retirer l'association.")
  }
}
