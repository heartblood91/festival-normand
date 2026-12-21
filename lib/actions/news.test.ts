import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  mockPrisma,
  mockRequireRole,
  mockUpdateTag,
  mockRevalidatePath,
  mockAfter,
  mockFillAlts,
  mockSpelling,
} = vi.hoisted(() => ({
  mockUpdateTag: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockAfter: vi.fn(),
  mockFillAlts: vi.fn(),
  mockSpelling: vi.fn(),
  mockPrisma: {
    news: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    $queryRawUnsafe: vi.fn().mockResolvedValue([]),
  },
  mockRequireRole: vi.fn(),
}))

mockRequireRole.mockResolvedValue({
  id: "admin-1",
  name: "Admin",
  email: "admin@test.fr",
  role: "ADMIN",
})

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/rbac", () => ({
  requireRole: mockRequireRole,
  getAuthenticatedUser: mockRequireRole,
}))
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath, updateTag: mockUpdateTag }))
vi.mock("next/server", () => ({ after: mockAfter }))
vi.mock("@/lib/images/auto-alt", () => ({ fillNewsAlts: mockFillAlts }))
vi.mock("@/lib/quality/spelling-review", () => ({ reviewNewsSpelling: mockSpelling }))

import { createNews, updateNews, deleteNews, getAdminNews, getAdminNewsById } from "./news"

const createFormData = (data: Record<string, string>): FormData => {
  const formData = new FormData()
  Object.entries(data).forEach(([key, value]) => {
    formData.append(key, value)
  })
  return formData
}

const validNewsData = {
  titleFr: "Nouvelle édition du festival",
  titleEn: "",
  slug: "nouvelle-edition-du-festival",
  contentFr: "<p>Le festival revient cette année avec de nombreuses nouveautés.</p>",
  contentEn: "",
  excerptFr: "Le festival revient cette année",
  excerptEn: "",
  coverImage: "",
  published: "true",
  publishedAt: "2026-03-13",
}

describe("createNews", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("creates news article successfully", async () => {
    mockPrisma.news.findUnique.mockResolvedValue(null)
    mockPrisma.news.create.mockResolvedValue({
      id: "test-id",
      slug: "nouvelle-edition-du-festival",
    })

    const result = await createNews(createFormData(validNewsData))

    expect(result.success).toBe(true)
    expect(result.newsId).toBe("test-id")
    expect(mockPrisma.news.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          titleFr: "Nouvelle édition du festival",
          slug: "nouvelle-edition-du-festival",
        }),
      })
    )
  })

  it("returns validation errors for invalid data", async () => {
    const result = await createNews(
      createFormData({ ...validNewsData, titleFr: "ab", contentFr: "short" })
    )

    expect(result.success).toBe(false)
    expect(result.errors).toBeDefined()
    expect(result.errors?.titleFr).toBeDefined()
    expect(result.errors?.contentFr).toBeDefined()
  })

  it("returns error for duplicate slug", async () => {
    mockPrisma.news.findUnique.mockResolvedValue({ id: "existing-id" })

    const result = await createNews(createFormData(validNewsData))

    expect(result.success).toBe(false)
    expect(result.errors?.slug).toBeDefined()
    expect(mockPrisma.news.create).not.toHaveBeenCalled()
  })

  it("handles database errors gracefully", async () => {
    mockPrisma.news.findUnique.mockResolvedValue(null)
    mockPrisma.news.create.mockRejectedValue(new Error("DB error"))

    const result = await createNews(createFormData(validNewsData))

    expect(result.success).toBe(false)
    expect(result.message).toContain("erreur")
  })
})

describe("updateNews", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrisma.news.findUnique.mockResolvedValue({ slug: validNewsData.slug, published: true })
  })

  it("updates news article successfully", async () => {
    mockPrisma.news.findFirst.mockResolvedValue(null)
    mockPrisma.news.update.mockResolvedValue({
      id: "test-id",
      slug: "nouvelle-edition-du-festival",
    })

    const result = await updateNews("test-id", createFormData(validNewsData))

    expect(result.success).toBe(true)
    expect(mockUpdateTag).toHaveBeenCalledWith("news")
    expect(mockPrisma.news.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "test-id" },
      })
    )
  })

  it("describes a cover left without text and proofreads the texts after the response", async () => {
    mockPrisma.news.findFirst.mockResolvedValue(null)
    mockPrisma.news.update.mockResolvedValue({
      id: "test-id",
      slug: "nouvelle-edition-du-festival",
      coverImage: "/media/uploads/cover.jpg",
      coverImageAltFr: null,
    })

    await updateNews("test-id", createFormData(validNewsData))
    expect(mockAfter).toHaveBeenCalledTimes(1)
    await mockAfter.mock.calls[0][0]()

    expect(mockFillAlts).toHaveBeenCalledWith("test-id", { userId: "admin-1" })
    expect(mockSpelling).toHaveBeenCalledWith("test-id", { userId: "admin-1" })
  })

  it("returns error for duplicate slug on different article", async () => {
    mockPrisma.news.findFirst.mockResolvedValue({ id: "other-id" })

    const result = await updateNews("test-id", createFormData(validNewsData))

    expect(result.success).toBe(false)
    expect(result.errors?.slug).toBeDefined()
  })

  it("dates the article when the form takes it offline, and forgets that date once online", async () => {
    mockPrisma.news.findFirst.mockResolvedValue(null)
    mockPrisma.news.update.mockResolvedValue({ id: "test-id", slug: validNewsData.slug })

    await updateNews("test-id", createFormData({ ...validNewsData, published: "false" }))
    expect(mockPrisma.news.update.mock.calls[0][0].data.unpublishedAt).toBeInstanceOf(Date)

    mockPrisma.news.findUnique.mockResolvedValue({ slug: validNewsData.slug, published: false })
    await updateNews("test-id", createFormData({ ...validNewsData, published: "false" }))
    expect(mockPrisma.news.update.mock.calls[1][0].data).not.toHaveProperty("unpublishedAt")

    await updateNews("test-id", createFormData(validNewsData))
    expect(mockPrisma.news.update.mock.calls[2][0].data.unpublishedAt).toBeNull()
  })

  it("refreshes the former address when the article moves", async () => {
    mockPrisma.news.findUnique.mockResolvedValue({ slug: "ancienne-adresse", published: true })
    mockPrisma.news.findFirst.mockResolvedValue(null)
    mockPrisma.news.update.mockResolvedValue({ id: "test-id", slug: validNewsData.slug })

    await updateNews("test-id", createFormData(validNewsData))

    const paths = mockRevalidatePath.mock.calls.map(([path]) => path).join(" ")
    expect(paths).toContain("/actualite/ancienne-adresse")
    expect(paths).toContain(`/actualite/${validNewsData.slug}`)
  })

  it("says so when the article no longer exists", async () => {
    mockPrisma.news.findUnique.mockResolvedValue(null)

    const result = await updateNews("test-id", createFormData(validNewsData))

    expect(result).toEqual({ success: false, message: "Cet article n'existe plus." })
    expect(mockPrisma.news.update).not.toHaveBeenCalled()
  })
})

describe("deleteNews", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("deletes news article successfully", async () => {
    mockPrisma.news.delete.mockResolvedValue({
      id: "test-id",
      slug: "nouvelle-edition-du-festival",
    })

    const result = await deleteNews("test-id")

    expect(result.success).toBe(true)
    expect(mockPrisma.news.delete).toHaveBeenCalledWith({
      where: { id: "test-id" },
    })
  })

  it("handles database errors gracefully", async () => {
    mockPrisma.news.delete.mockRejectedValue(new Error("Not found"))

    const result = await deleteNews("test-id")

    expect(result.success).toBe(false)
    expect(result.message).toContain("erreur")
  })
})

describe("getAdminNews", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns all news without search", async () => {
    const mockNews = [{ id: "1", titleFr: "Article 1" }]
    mockPrisma.news.count.mockResolvedValue(1)
    mockPrisma.news.findMany.mockResolvedValue(mockNews)

    const result = await getAdminNews()

    expect(result).toEqual({
      items: mockNews,
      total: 1,
      page: 1,
      totalPages: 1,
    })
    expect(mockPrisma.news.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
        orderBy: { publishedAt: "desc" },
      })
    )
  })

  it("lists as drafts the articles never put online, whatever their date", async () => {
    mockPrisma.news.count.mockResolvedValue(0)
    mockPrisma.news.findMany.mockResolvedValue([])

    await getAdminNews({ status: "draft" })

    expect(mockPrisma.news.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { published: false, unpublishedAt: null } })
    )
  })

  it("filters news by search query via unaccent", async () => {
    mockPrisma.news.count.mockResolvedValue(0)
    mockPrisma.news.findMany.mockResolvedValue([])
    mockPrisma.$queryRawUnsafe.mockResolvedValue([{ id: "match-1" }])

    await getAdminNews({ search: "festival" })

    expect(mockPrisma.$queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining("unaccent"),
      "%festival%"
    )
    expect(mockPrisma.news.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { in: ["match-1"] },
        }),
      })
    )
  })
})

describe("getAdminNewsById", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns news by id", async () => {
    const mockArticle = { id: "test-id", titleFr: "Test Article" }
    mockPrisma.news.findUnique.mockResolvedValue(mockArticle)

    const result = await getAdminNewsById("test-id")

    expect(result).toEqual(mockArticle)
  })

  it("returns null for non-existent article", async () => {
    mockPrisma.news.findUnique.mockResolvedValue(null)

    const result = await getAdminNewsById("non-existent")

    expect(result).toBeNull()
  })
})

describe("auth guards", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireRole.mockResolvedValue({
      id: "admin-1",
      name: "Admin",
      email: "admin@test.fr",
      role: "ADMIN",
    })
  })

  it("createNews does not touch the DB when unauthenticated", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized: not authenticated"))

    const result = await createNews(createFormData(validNewsData))

    expect(result.success).toBe(false)
    expect(mockPrisma.news.create).not.toHaveBeenCalled()
  })

  it("deleteNews does not touch the DB when unauthenticated", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized: not authenticated"))

    const result = await deleteNews("any-id")

    expect(result.success).toBe(false)
    expect(mockPrisma.news.delete).not.toHaveBeenCalled()
  })

  it("getAdminNews throws when unauthenticated", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized: not authenticated"))

    await expect(getAdminNews()).rejects.toThrow("Unauthorized")
    expect(mockPrisma.news.findMany).not.toHaveBeenCalled()
  })
})
