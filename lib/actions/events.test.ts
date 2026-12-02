import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  mockPrisma,
  mockRequireRole,
  mockUpdateTag,
  mockRefreshQuality,
  mockPlanEditorSave,
  mockMarkHuman,
  mockSettle,
  mockAfter,
  mockFillEventAlts,
  mockReviewSpelling,
} = vi.hoisted(() => ({
  mockAfter: vi.fn(),
  mockReviewSpelling: vi.fn(),
  mockFillEventAlts: vi.fn(),
  mockPlanEditorSave: vi.fn(),
  mockSettle: vi.fn(),
  mockMarkHuman: vi.fn(),
  mockRefreshQuality: vi.fn(),
  mockUpdateTag: vi.fn(),
  mockPrisma: {
    event: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
    $queryRawUnsafe: vi.fn().mockResolvedValue([]),
  },
  mockRequireRole: vi.fn(),
}))

// Default: an authenticated EDITOR. Implementation survives clearAllMocks.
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

vi.mock("@/lib/quality/store", () => ({ refreshEventQualitySafely: mockRefreshQuality }))
// The markers have their own tests (lib/tourinsoft/changes.test.ts).
vi.mock("@/lib/tourinsoft/changes", () => ({
  TRACKED_SELECT: {},
  planEditorSave: mockPlanEditorSave,
  markHumanAction: mockMarkHuman,
  settleEditorValue: mockSettle,
}))

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  updateTag: mockUpdateTag,
}))
vi.mock("next/server", () => ({ after: mockAfter }))
vi.mock("@/lib/images/auto-alt", () => ({ fillEventAlts: mockFillEventAlts }))
vi.mock("@/lib/quality/spelling-review", () => ({ reviewEventSpelling: mockReviewSpelling }))

import * as eventActions from "./events"

const {
  createEvent,
  updateEvent,
  unpublishEvents,
  publishEvents,
  setEventsFeatured,
  setEventsPricingType,
  getAdminEvents,
  getAdminEventById,
} = eventActions

const createFormData = (data: Record<string, string>): FormData => {
  const formData = new FormData()
  Object.entries(data).forEach(([key, value]) => {
    formData.append(key, value)
  })
  return formData
}

const validEventData = {
  titleFr: "Festival de Lumières à Caen",
  titleEn: "",
  slug: "festival-de-lumieres-a-caen",
  descriptionFr: "Un magnifique événement de mise en lumière du patrimoine caennais.",
  descriptionEn: "",
  location: "Château de Caen",
  city: "Caen",
  postalCode: "14000",
  department: "CALVADOS",
  category: "ILLUMINATIONS",
  dateStart: "2026-05-29",
  dateEnd: "",
  timeStart: "20:00",
  timeEnd: "23:00",
  pricingFr: "Gratuit",
  pricingEn: "",
  organizer: "Ville de Caen",
  email: "contact@caen.fr",
  phone: "",
  website: "",
  latitude: "49.1844",
  longitude: "-0.3706",
  coverImage: "",
  featured: "false",
  accessible: "true",
  published: "true",
}

describe("createEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("creates event successfully with valid data", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(null)
    mockPrisma.event.create.mockResolvedValue({
      id: "test-id",
      slug: "festival-de-lumieres-a-caen",
    })

    const result = await createEvent(createFormData(validEventData))

    expect(result.success).toBe(true)
    expect(result.eventId).toBe("test-id")
    expect(mockRefreshQuality).toHaveBeenCalledWith("test-id")
    expect(mockPrisma.event.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          titleFr: "Festival de Lumières à Caen",
          slug: "festival-de-lumieres-a-caen",
          department: "CALVADOS",
          category: "ILLUMINATIONS",
          accessible: true,
          humanActionAt: expect.any(Date),
        }),
      })
    )
  })

  it("connects the ticked themes on creation", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(null)
    mockPrisma.event.create.mockResolvedValue({ id: "new", slug: "x" })

    await createEvent(createFormData({ ...validEventData, themeIds: "t1" }))

    expect(mockPrisma.event.create.mock.calls[0][0].data.themes).toEqual({
      connect: [{ id: "t1" }],
    })
  })

  it("returns validation errors for invalid data", async () => {
    const result = await createEvent(
      createFormData({ ...validEventData, titleFr: "ab", descriptionFr: "short" })
    )

    expect(result.success).toBe(false)
    expect(result.errors).toBeDefined()
    expect(result.errors?.titleFr).toBeDefined()
    expect(result.errors?.descriptionFr).toBeDefined()
  })

  it("returns error for duplicate slug", async () => {
    mockPrisma.event.findUnique.mockResolvedValue({ id: "existing-id" })

    const result = await createEvent(createFormData(validEventData))

    expect(result.success).toBe(false)
    expect(result.errors?.slug).toBeDefined()
    expect(mockPrisma.event.create).not.toHaveBeenCalled()
  })

  it("handles database errors gracefully", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(null)
    mockPrisma.event.create.mockRejectedValue(new Error("DB error"))

    const result = await createEvent(createFormData(validEventData))

    expect(result.success).toBe(false)
    expect(result.message).toContain("erreur")
  })
})

describe("updateEvent", () => {
  const commit = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mockPlanEditorSave.mockResolvedValue({ editorEditedFields: [], changed: [], commit })
  })

  it("marks the fields the editor changed and settles waiting Tourinsoft changes", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.findUnique.mockResolvedValue({ published: true, pricingType: "UNKNOWN" })
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })
    mockPlanEditorSave.mockResolvedValue({
      editorEditedFields: ["city"],
      changed: ["city"],
      commit,
    })

    await updateEvent("test-id", createFormData(validEventData))
    expect(mockPlanEditorSave).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "test-id",
        next: expect.objectContaining({ city: validEventData.city }),
      })
    )
    expect(mockPrisma.event.update.mock.calls[0][0].data.editorEditedFields).toEqual(["city"])
    // The first save marks the event: Tourinsoft changes wait for a choice from now on.
    expect(mockPrisma.event.update.mock.calls[0][0].data.humanActionAt).toEqual(expect.any(Date))
    expect(commit).toHaveBeenCalledWith(expect.objectContaining({ id: "admin-1", name: "Admin" }))
  })

  it("updates event successfully", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.update.mockResolvedValue({
      id: "test-id",
      slug: "festival-de-lumieres-a-caen",
    })

    const result = await updateEvent("test-id", createFormData(validEventData))

    expect(result.success).toBe(true)
    expect(mockUpdateTag).toHaveBeenCalledWith("events")
    expect(mockRefreshQuality).toHaveBeenCalledWith("test-id")
    expect(mockPrisma.event.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "test-id" },
      })
    )
  })

  it("has the AI describe a cover saved without text alternative, after the response", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.findUnique.mockResolvedValue({ published: false, coverImage: "/media/a.webp" })
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })

    await updateEvent(
      "test-id",
      createFormData({ ...validEventData, coverImage: "/media/b.webp", published: "false" })
    )

    const { data } = mockPrisma.event.update.mock.calls[0][0]
    // A new cover clears the last failure: the AI gets a fresh try.
    expect(data).toMatchObject({ coverImageAltByAi: false, coverImageAltFailedAt: null })
    expect(mockFillEventAlts).not.toHaveBeenCalled()
    for (const [task] of mockAfter.mock.calls) await task()
    expect(mockFillEventAlts).toHaveBeenCalledWith("test-id", { userId: "admin-1" })
  })

  it("keeps the AI mark of an untouched generated alt and asks nothing more", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.findUnique.mockResolvedValue({ published: true, coverImage: "/media/a.webp" })
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })

    await updateEvent(
      "test-id",
      createFormData({
        ...validEventData,
        coverImage: "/media/a.webp",
        coverImageAltFr: "Façade du château illuminée",
        coverImageAltByAi: "true",
      })
    )

    expect(mockPrisma.event.update.mock.calls[0][0].data).toMatchObject({
      coverImageAltFr: "Façade du château illuminée",
      coverImageAltByAi: true,
    })
    for (const [task] of mockAfter.mock.calls) await task()
    expect(mockFillEventAlts).not.toHaveBeenCalled()
  })

  it("has the AI proofread the saved texts after the response, without changing them", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.findUnique.mockResolvedValue({ published: false, coverImage: null })
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })

    await updateEvent("test-id", createFormData({ ...validEventData, titleFr: "Le chateau" }))

    expect(mockPrisma.event.update.mock.calls[0][0].data).toMatchObject({ titleFr: "Le chateau" })
    expect(mockReviewSpelling).not.toHaveBeenCalled()
    for (const [task] of mockAfter.mock.calls) await task()
    expect(mockReviewSpelling).toHaveBeenCalledWith("test-id", { userId: "admin-1" })
  })

  it("locks the pricing type against the sync when an editor changes it", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.findUnique.mockResolvedValue({ published: true, pricingType: "UNKNOWN" })
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })

    await updateEvent("test-id", createFormData({ ...validEventData, pricingType: "FREE" }))
    expect(mockPrisma.event.update.mock.calls[0][0].data).toMatchObject({
      pricingType: "FREE",
      pricingTypeSetByEditor: true,
    })

    await updateEvent("test-id", createFormData({ ...validEventData, pricingType: "UNKNOWN" }))
    const unchanged = mockPrisma.event.update.mock.calls[1][0].data
    expect(unchanged).not.toHaveProperty("pricingType")
    expect(unchanged).not.toHaveProperty("pricingTypeSetByEditor")
  })

  it("locks the children's pricing type on its own", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.findUnique.mockResolvedValue({
      published: true,
      pricingType: "UNKNOWN",
      childrenPricingType: "UNKNOWN",
    })
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })

    await updateEvent(
      "test-id",
      createFormData({ ...validEventData, pricingType: "UNKNOWN", childrenPricingType: "FREE" })
    )
    const data = mockPrisma.event.update.mock.calls[0][0].data
    expect(data).toMatchObject({
      childrenPricingType: "FREE",
      childrenPricingTypeSetByEditor: true,
    })
    expect(data).not.toHaveProperty("pricingTypeSetByEditor")
  })

  it("creates an event with both pricing types, locking only the chosen ones", async () => {
    mockPrisma.event.findUnique.mockResolvedValue(null)
    mockPrisma.event.create.mockResolvedValue({ id: "new-id", slug: "x" })

    await createEvent(
      createFormData({ ...validEventData, pricingType: "UNKNOWN", childrenPricingType: "PAID" })
    )
    expect(mockPrisma.event.create.mock.calls[0][0].data).toMatchObject({
      pricingType: "UNKNOWN",
      pricingTypeSetByEditor: false,
      childrenPricingType: "PAID",
      childrenPricingTypeSetByEditor: true,
    })
  })

  it("rejects an unknown pricing type", async () => {
    const result = await updateEvent(
      "test-id",
      createFormData({ ...validEventData, pricingType: "CHEAP", childrenPricingType: "CHEAP" })
    )
    expect(result.success).toBe(false)
    expect(result.errors?.pricingType).toBeDefined()
    expect(result.errors?.childrenPricingType).toBeDefined()
  })

  it("replaces the themes with the ticked ones", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })

    await updateEvent("test-id", createFormData({ ...validEventData, themeIds: "t1,t2" }))
    expect(mockPrisma.event.update.mock.calls[0][0].data.themes).toEqual({
      set: [{ id: "t1" }, { id: "t2" }],
    })

    await updateEvent("test-id", createFormData({ ...validEventData, themeIds: "" }))
    expect(mockPrisma.event.update.mock.calls[1][0].data.themes).toEqual({ set: [] })
  })

  it("leaves the themes alone when the form has no theme field", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })

    await updateEvent("test-id", createFormData(validEventData))

    expect(mockPrisma.event.update.mock.calls[0][0].data).not.toHaveProperty("themes")
  })

  it("saves the collect link, and clears its title and image with it", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })
    const collect = {
      fundraisingUrl: "https://www.fondation-patrimoine.org/les-projets/abbaye/123",
      fundraisingTitle: "Abbaye aux Hommes",
      fundraisingImage: "https://strapi-upload.cdn.fondation-patrimoine.org/thumb.jpg",
    }

    await updateEvent("test-id", createFormData({ ...validEventData, ...collect }))
    expect(mockPrisma.event.update.mock.calls[0][0].data).toMatchObject(collect)

    await updateEvent(
      "test-id",
      createFormData({ ...validEventData, ...collect, fundraisingUrl: "" })
    )
    expect(mockPrisma.event.update.mock.calls[1][0].data).toMatchObject({
      fundraisingUrl: null,
      fundraisingTitle: null,
      fundraisingImage: null,
    })

    // A form without the collect field (bulk tools) keeps the attached collect.
    await updateEvent("test-id", createFormData(validEventData))
    expect(mockPrisma.event.update.mock.calls[2][0].data).not.toHaveProperty("fundraisingUrl")
  })

  it("saves the place history link, clears it, and leaves it alone when absent", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)
    mockPrisma.event.update.mockResolvedValue({ id: "test-id", slug: "x" })
    const historyUrl = "https://fr.wikipedia.org/wiki/Abbaye_aux_Hommes"

    await updateEvent("test-id", createFormData({ ...validEventData, historyUrl }))
    expect(mockPrisma.event.update.mock.calls[0][0].data).toMatchObject({ historyUrl })

    await updateEvent("test-id", createFormData({ ...validEventData, historyUrl: "" }))
    expect(mockPrisma.event.update.mock.calls[1][0].data).toMatchObject({ historyUrl: null })

    await updateEvent("test-id", createFormData(validEventData))
    expect(mockPrisma.event.update.mock.calls[2][0].data).not.toHaveProperty("historyUrl")
  })

  it("returns error for duplicate slug on different event", async () => {
    mockPrisma.event.findFirst.mockResolvedValue({ id: "other-id" })

    const result = await updateEvent("test-id", createFormData(validEventData))

    expect(result.success).toBe(false)
    expect(result.errors?.slug).toBeDefined()
  })

  it("returns validation errors for invalid data", async () => {
    const result = await updateEvent("test-id", createFormData({ ...validEventData, city: "" }))

    expect(result.success).toBe(false)
    expect(result.errors?.city).toBeDefined()
  })
})

describe("unpublishEvents", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("unpublishes the published events among the selection, keeping every row", async () => {
    mockPrisma.event.findMany.mockResolvedValue([
      { id: "1", slug: "a" },
      { id: "2", slug: "b" },
    ])
    mockPrisma.event.updateMany.mockResolvedValue({ count: 2 })

    const result = await unpublishEvents(["1", "2", "3"])

    expect(result).toEqual({ success: true, message: "2 événements dépubliés." })
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["1", "2", "3"] }, published: true },
      select: { id: true, slug: true },
    })
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["1", "2"] }, published: true },
      data: { published: false, unpublishedAt: expect.any(Date) },
    })
    // "3" was already unpublished: it is not marked as touched by hand.
    expect(mockMarkHuman).toHaveBeenCalledWith(["1", "2"])
  })

  it("refuses an empty selection", async () => {
    const result = await unpublishEvents([])

    expect(result.success).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })

  it("handles database errors gracefully", async () => {
    mockPrisma.event.findMany.mockResolvedValue([])
    mockPrisma.event.updateMany.mockRejectedValue(new Error("down"))

    const result = await unpublishEvents(["1"])

    expect(result.success).toBe(false)
    expect(result.message).toContain("erreur")
  })

  it("exposes no way to delete an event", () => {
    expect(Object.keys(eventActions).filter((name) => /delete/i.test(name))).toEqual([])
  })
})

const draft = (
  id: string,
  titleFr: string,
  cover: Partial<Record<string, string | null>> = {}
) => ({
  id,
  slug: id,
  titleFr,
  coverImage: null,
  coverImageAltFr: null,
  descriptionFr: "<p>Texte</p>",
  descriptionEn: null,
  ...cover,
})

describe("publishEvents", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("publishes the drafts that pass the alt checks and names the others", async () => {
    mockPrisma.event.findMany.mockResolvedValue([
      draft("1", "Église"),
      draft("2", "Abbaye", { coverImage: "/c.jpg", coverImageAltFr: "" }),
    ])
    mockPrisma.event.updateMany.mockResolvedValue({ count: 1 })

    const result = await publishEvents(["1", "2"])

    expect(mockPrisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["1", "2"] }, published: false } })
    )
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["1"] }, published: false },
      data: { published: true, publishedAt: expect.any(Date), unpublishedAt: null },
    })
    // Only the published one: the refused draft keeps following Tourinsoft.
    expect(mockMarkHuman).toHaveBeenCalledWith(["1"])
    expect(result).toEqual({
      success: true,
      message:
        "1 événement publié. Non publié(s) : Abbaye (image de couverture sans texte alternatif).",
    })
  })

  it("fails when nothing can be published", async () => {
    mockPrisma.event.findMany.mockResolvedValue([draft("2", "Abbaye", { coverImage: "/c.jpg" })])

    const result = await publishEvents(["2"])

    expect(result.success).toBe(false)
    expect(result.message).toContain("Abbaye")
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })

  it("checks the role before reading", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized"))

    const result = await publishEvents(["1"])

    expect(result.success).toBe(false)
    expect(mockPrisma.event.findMany).not.toHaveBeenCalled()
  })
})

describe("setEventsFeatured", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("features or unfeatures the selection", async () => {
    mockPrisma.event.findMany.mockResolvedValue([
      { id: "1", slug: "a" },
      { id: "2", slug: "b" },
    ])
    mockPrisma.event.updateMany.mockResolvedValue({ count: 2 })

    const result = await setEventsFeatured(["1", "2", "3"], true)

    // "3" is already featured: only the events that change are written and marked.
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["1", "2", "3"] }, featured: false },
      select: { id: true, slug: true },
    })
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["1", "2"] } },
      data: { featured: true },
    })
    expect(mockMarkHuman).toHaveBeenCalledWith(["1", "2"])
    expect(result).toEqual({ success: true, message: "2 événements mis à la une." })
  })

  it("checks the role before writing", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized"))

    const result = await setEventsFeatured(["1"], false)

    expect(result.success).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })
})

describe("setEventsPricingType", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("sets and locks the price, settles Tourinsoft and refreshes quality", async () => {
    mockPrisma.event.findMany.mockResolvedValue([
      { id: "1", slug: "a", published: true },
      { id: "2", slug: "b", published: false },
    ])
    mockPrisma.event.updateMany.mockResolvedValue({ count: 2 })

    const result = await setEventsPricingType(["1", "2", "gone"], "FREE")

    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["1", "2"] } },
      data: { pricingType: "FREE", pricingTypeSetByEditor: true },
    })
    expect(mockSettle).toHaveBeenCalledWith(
      ["1", "2"],
      "pricingType",
      "FREE",
      expect.objectContaining({ id: "admin-1" })
    )
    expect(mockMarkHuman).toHaveBeenCalledWith(["1", "2"])
    expect(mockRefreshQuality).toHaveBeenCalledTimes(2)
    expect(mockUpdateTag).toHaveBeenCalled()
    expect(result).toEqual({
      success: true,
      message: "Tarif « Gratuit » défini sur 2 événements.",
    })
  })

  it.each(["UNKNOWN", "CHEAP"])("refuses %s", async (pricingType) => {
    const result = await setEventsPricingType(["1"], pricingType as "FREE")

    expect(result.success).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })

  it("refuses an empty or oversized selection", async () => {
    expect((await setEventsPricingType([], "PAID")).success).toBe(false)
    const many = Array.from({ length: 201 }, (_, index) => String(index))
    expect((await setEventsPricingType(many, "PAID")).success).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })

  it("checks the role before writing", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized"))

    const result = await setEventsPricingType(["1"], "PAID")

    expect(result.success).toBe(false)
    expect(mockPrisma.event.findMany).not.toHaveBeenCalled()
  })
})

describe("getAdminEvents", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    ["tourinsoft", { tourinsoftId: { not: null } }],
    ["manual", { tourinsoftId: null }],
  ] as const)("filters by source %s", async (source, where) => {
    mockPrisma.event.count.mockResolvedValue(0)
    mockPrisma.event.findMany.mockResolvedValue([])

    await getAdminEvents({ source })

    expect(mockPrisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        select: expect.objectContaining({ tourinsoftId: true, tourinsoftUpdatedAt: true }),
      })
    )
  })

  it("returns all events without search", async () => {
    const mockEvents = [
      { id: "1", titleFr: "Event 1" },
      { id: "2", titleFr: "Event 2" },
    ]
    mockPrisma.event.count.mockResolvedValue(2)
    mockPrisma.event.findMany.mockResolvedValue(mockEvents)

    const result = await getAdminEvents()

    expect(result).toEqual({
      items: mockEvents,
      total: 2,
      page: 1,
      totalPages: 1,
    })
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
        orderBy: [{ createdAt: "desc" }],
      })
    )
  })

  it("filters events by search query via unaccent", async () => {
    mockPrisma.event.count.mockResolvedValue(0)
    mockPrisma.event.findMany.mockResolvedValue([])
    mockPrisma.$queryRawUnsafe.mockResolvedValue([{ id: "match-1" }])

    await getAdminEvents({ search: "Caen" })

    expect(mockPrisma.$queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining("unaccent"),
      "%Caen%"
    )
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { in: ["match-1"] },
        }),
      })
    )
  })
})

describe("getAdminEventById", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns event by id", async () => {
    const mockEvent = { id: "test-id", titleFr: "Test Event" }
    mockPrisma.event.findFirst.mockResolvedValue(mockEvent)

    const result = await getAdminEventById("test-id")

    expect(result).toEqual(mockEvent)
    expect(mockPrisma.event.findFirst).toHaveBeenCalledWith({
      where: { id: "test-id" },
      include: { themes: { select: { id: true } } },
    })
  })

  it("returns null for non-existent event", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)

    const result = await getAdminEventById("non-existent")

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

  it("createEvent does not touch the DB when the caller is unauthenticated", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized: not authenticated"))

    const result = await createEvent(createFormData(validEventData))

    expect(result.success).toBe(false)
    expect(mockPrisma.event.create).not.toHaveBeenCalled()
  })

  it("unpublishEvents does not touch the DB when the caller is unauthenticated", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized: not authenticated"))

    const result = await unpublishEvents(["any-id"])

    expect(result.success).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })

  it("getAdminEvents throws when the caller is unauthenticated", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("Unauthorized: not authenticated"))

    await expect(getAdminEvents()).rejects.toThrow("Unauthorized")
    expect(mockPrisma.event.findMany).not.toHaveBeenCalled()
  })
})

describe("local editor scope", () => {
  const localEditor = {
    id: "local-1",
    name: "Camille",
    email: "camille@test.fr",
    role: "EDITOR",
    departments: ["CALVADOS"],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireRole.mockResolvedValueOnce(localEditor)
  })

  it("lists only the events of the editor's departments", async () => {
    mockPrisma.event.count.mockResolvedValue(0)
    mockPrisma.event.findMany.mockResolvedValue([])

    await getAdminEvents({ department: "EURE" })

    expect(mockPrisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { AND: [{ department: "EURE" }, { department: { in: ["CALVADOS"] } }] },
      })
    )
  })

  it("does not open an event of another department", async () => {
    mockPrisma.event.findFirst.mockResolvedValue(null)

    await getAdminEventById("eure-event")

    expect(mockPrisma.event.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "eure-event", department: { in: ["CALVADOS"] } } })
    )
  })

  it("refuses to create an event in another department", async () => {
    const result = await createEvent(createFormData({ ...validEventData, department: "EURE" }))

    expect(result.success).toBe(false)
    expect(result.errors?.department).toBeDefined()
    expect(mockPrisma.event.create).not.toHaveBeenCalled()
  })

  it("refuses a crafted update of an event of another department", async () => {
    // One of the requested events is outside CALVADOS.
    mockPrisma.event.count.mockResolvedValue(1)

    const result = await updateEvent("eure-event", createFormData(validEventData))

    expect(result).toEqual({ success: false, message: expect.stringContaining("refusée") })
    expect(mockPrisma.event.count).toHaveBeenCalledWith({
      where: { id: { in: ["eure-event"] }, department: { notIn: ["CALVADOS"] } },
    })
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
  })

  it("refuses to move one of its events to another department", async () => {
    mockPrisma.event.count.mockResolvedValue(0)

    const result = await updateEvent(
      "calvados-event",
      createFormData({ ...validEventData, department: "EURE" })
    )

    expect(result.success).toBe(false)
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
  })

  it.each([
    ["unpublishEvents", () => unpublishEvents(["calvados-event", "eure-event"])],
    ["publishEvents", () => publishEvents(["eure-event"])],
    ["setEventsFeatured", () => setEventsFeatured(["eure-event"], true)],
    ["setEventsPricingType", () => setEventsPricingType(["eure-event"], "FREE")],
  ])("refuses a crafted %s on another department", async (_, run) => {
    mockPrisma.event.count.mockResolvedValue(1)

    const result = await run()

    expect(result.success).toBe(false)
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })
})
