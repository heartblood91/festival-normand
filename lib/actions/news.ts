"use server"

import { after } from "next/server"
import { fillNewsAlts } from "@/lib/images/auto-alt"
import { expirePublicData, revalidatePublic } from "@/lib/revalidate-public"
import { prisma } from "@/lib/prisma"
import { reviewNewsSpelling } from "@/lib/quality/spelling-review"
import { requireRole } from "@/lib/rbac"
import { newsSchema } from "@/lib/schemas/news"
import { searchNewsIds } from "@/lib/search"
import type { AdminNewsListItem } from "@/lib/types/admin"

export type NewsActionResult = {
  success: boolean
  message: string
  errors?: Record<string, string[]>
  newsId?: string
}

type GetAdminNewsParams = {
  search?: string
  page?: number
  limit?: number
  status?: "published" | "draft" | "depublished" | "all"
}

type GetAdminNewsResult = {
  items: AdminNewsListItem[]
  total: number
  page: number
  totalPages: number
}

export const getAdminNews = async ({
  search,
  page = 1,
  limit = 25,
  status = "all",
}: GetAdminNewsParams = {}): Promise<GetAdminNewsResult> => {
  await requireRole("EDITOR")

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {}

  if (search) {
    const matchedIds = await searchNewsIds(search)
    where.id = { in: matchedIds }
  }

  if (status === "published") {
    where.published = true
  } else if (status === "draft") {
    // An article always has a date (it may be planned): only `unpublishedAt` tells it was online.
    where.published = false
    where.unpublishedAt = null
  } else if (status === "depublished") {
    where.published = false
    where.unpublishedAt = { not: null }
  }

  const total = await prisma.news.count({ where })
  const totalPages = Math.ceil(total / limit)
  const skip = (page - 1) * limit

  const items = await prisma.news.findMany({
    where,
    orderBy: { publishedAt: "desc" },
    skip,
    take: limit,
    select: {
      id: true,
      titleFr: true,
      slug: true,
      excerptFr: true,
      coverImage: true,
      published: true,
      publishedAt: true,
      unpublishedAt: true,
    },
  })

  return { items, total, page, totalPages }
}

export const getAdminNewsById = async (id: string) => {
  await requireRole("EDITOR")
  return prisma.news.findUnique({ where: { id } })
}

// As for events: the AI describes a cover left without text and proofreads the
// French texts after the response; the editor applies the correction, or not.
const reviewNewsLater = (
  news: { id: string; coverImage: string | null; coverImageAltFr: string | null },
  userId: string
) =>
  after(async () => {
    if (news.coverImage && !news.coverImageAltFr?.trim()) {
      try {
        await fillNewsAlts(news.id, { userId })
      } catch (error) {
        console.error(`Automatic alt text of news ${news.id} failed:`, error)
      }
    }
    try {
      await reviewNewsSpelling(news.id, { userId })
    } catch (error) {
      console.error(`Spelling review of news ${news.id} failed:`, error)
    }
  })

export const createNews = async (formData: FormData): Promise<NewsActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    const raw = extractNewsFormData(formData)
    const result = newsSchema.safeParse(raw)

    if (!result.success) {
      return {
        success: false,
        message: "Veuillez corriger les erreurs dans le formulaire.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      }
    }

    const data = result.data

    const existing = await prisma.news.findUnique({ where: { slug: data.slug } })
    if (existing) {
      return {
        success: false,
        message: "Cette adresse est déjà utilisée par un autre article.",
        errors: { slug: ["Cette adresse est déjà utilisée"] },
      }
    }

    const news = await prisma.news.create({
      data: {
        titleFr: data.titleFr,
        titleEn: data.titleEn || null,
        slug: data.slug,
        contentFr: data.contentFr,
        contentEn: data.contentEn || null,
        excerptFr: data.excerptFr || null,
        excerptEn: data.excerptEn || null,
        coverImage: data.coverImage || null,
        coverImageAltFr: data.coverImageAltFr?.trim() || null,
        coverImageAltEn: data.coverImageAltEn?.trim() || null,
        coverImageAltByAi:
          formData.get("coverImageAltByAi") === "true" && Boolean(data.coverImageAltFr?.trim()),
        coverImageAltFailedAt: null,
        published: data.published,
        publishedAt: new Date(data.publishedAt),
      },
    })

    expirePublicData("news")

    revalidatePublic("/actualites", `/actualite/${news.slug}`, "/")
    reviewNewsLater(news, user.id)

    return {
      success: true,
      message: "Article créé avec succès.",
      newsId: news.id,
    }
  } catch {
    return {
      success: false,
      message: "Une erreur est survenue lors de la création de l'article.",
    }
  }
}

export const updateNews = async (id: string, formData: FormData): Promise<NewsActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    const raw = extractNewsFormData(formData)
    const result = newsSchema.safeParse(raw)

    if (!result.success) {
      return {
        success: false,
        message: "Veuillez corriger les erreurs dans le formulaire.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      }
    }

    const data = result.data

    const previous = await prisma.news.findUnique({
      where: { id },
      select: { slug: true, published: true },
    })
    if (!previous) {
      return { success: false, message: "Cet article n'existe plus." }
    }

    const existing = await prisma.news.findFirst({
      where: { slug: data.slug, id: { not: id } },
    })
    if (existing) {
      return {
        success: false,
        message: "Cette adresse est déjà utilisée par un autre article.",
        errors: { slug: ["Cette adresse est déjà utilisée"] },
      }
    }

    const news = await prisma.news.update({
      where: { id },
      data: {
        titleFr: data.titleFr,
        titleEn: data.titleEn || null,
        slug: data.slug,
        contentFr: data.contentFr,
        contentEn: data.contentEn || null,
        excerptFr: data.excerptFr || null,
        excerptEn: data.excerptEn || null,
        coverImage: data.coverImage || null,
        coverImageAltFr: data.coverImageAltFr?.trim() || null,
        coverImageAltEn: data.coverImageAltEn?.trim() || null,
        coverImageAltByAi:
          formData.get("coverImageAltByAi") === "true" && Boolean(data.coverImageAltFr?.trim()),
        coverImageAltFailedAt: null,
        published: data.published,
        publishedAt: new Date(data.publishedAt),
        ...(data.published ? { unpublishedAt: null } : {}),
        ...(previous.published && !data.published ? { unpublishedAt: new Date() } : {}),
      },
    })

    expirePublicData("news")

    revalidatePublic(
      "/actualites",
      ...new Set([previous.slug, news.slug].map((slug) => `/actualite/${slug}`)),
      "/"
    )
    reviewNewsLater(news, user.id)

    return {
      success: true,
      message: "Article mis à jour avec succès.",
      newsId: news.id,
    }
  } catch {
    return {
      success: false,
      message: "Une erreur est survenue lors de la mise à jour de l'article.",
    }
  }
}

export const deleteNews = async (id: string): Promise<NewsActionResult> => {
  try {
    await requireRole("EDITOR")
    const news = await prisma.news.delete({ where: { id } })

    expirePublicData("news")

    revalidatePublic("/actualites", `/actualite/${news.slug}`, "/")

    return {
      success: true,
      message: "Article supprimé avec succès.",
    }
  } catch {
    return {
      success: false,
      message: "Une erreur est survenue lors de la suppression de l'article.",
    }
  }
}

export const bulkDeleteNews = async (ids: string[]): Promise<NewsActionResult> => {
  try {
    await requireRole("EDITOR")
    if (!ids.length) {
      return {
        success: false,
        message: "Aucun article sélectionné.",
      }
    }

    const articles = await prisma.news.findMany({
      where: { id: { in: ids } },
      select: { slug: true },
    })

    await prisma.news.deleteMany({
      where: { id: { in: ids } },
    })

    expirePublicData("news")

    revalidatePublic("/actualites", ...articles.map((article) => `/actualite/${article.slug}`), "/")

    return {
      success: true,
      message: `${ids.length} article${ids.length > 1 ? "s" : ""} supprimé${ids.length > 1 ? "s" : ""} avec succès.`,
    }
  } catch {
    return {
      success: false,
      message: "Une erreur est survenue lors de la suppression des articles.",
    }
  }
}

const extractNewsFormData = (formData: FormData) => ({
  titleFr: (formData.get("titleFr") as string) ?? "",
  titleEn: (formData.get("titleEn") as string) ?? "",
  slug: (formData.get("slug") as string) ?? "",
  contentFr: (formData.get("contentFr") as string) ?? "",
  contentEn: (formData.get("contentEn") as string) ?? "",
  excerptFr: (formData.get("excerptFr") as string) ?? "",
  excerptEn: (formData.get("excerptEn") as string) ?? "",
  coverImage: (formData.get("coverImage") as string) ?? "",
  coverImageAltFr: (formData.get("coverImageAltFr") as string) ?? "",
  coverImageAltEn: (formData.get("coverImageAltEn") as string) ?? "",
  published: formData.get("published") !== "false",
  publishedAt: (formData.get("publishedAt") as string) ?? "",
})
