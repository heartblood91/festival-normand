import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPrisma, translateMock, aiConfigured, uploadMock } = vi.hoisted(() => ({
  mockPrisma: {
    event: { findUniqueOrThrow: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    tourinsoftChange: { findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
  },
  translateMock: vi.fn(),
  aiConfigured: { value: false },
  uploadMock: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/storage", () => ({ uploadImageFromUrl: uploadMock }))
vi.mock("@/lib/ai/client", () => ({
  isAiConfigured: () => aiConfigured.value,
  translateText: translateMock,
}))

import {
  markEditorEdited,
  markHumanAction,
  planEditorSave,
  resolveTourinsoftChanges,
  settleEditorValue,
} from "./changes"
import type { TrackedValues } from "./tracked-fields"

const stored: TrackedValues = {
  titleFr: "Canon",
  descriptionFr: "Le canon tonne.",
  location: "Château",
  city: "Caen",
  postalCode: "14000",
  department: "CALVADOS",
  category: "VISITES",
  latitude: 49.18,
  longitude: -0.37,
  dateStart: new Date("2027-05-21T00:00:00Z"),
  dateEnd: new Date("2027-05-22T00:00:00Z"),
  timeStart: "21:00",
  timeEnd: null,
  pricingFr: null,
  pricingType: "FREE",
  childrenPricingType: "UNKNOWN",
  childrenPriceMin: null,
  childrenPriceMax: null,
  organizer: null,
  email: null,
  phone: null,
  website: null,
  photos: [],
}

const current = {
  ...stored,
  editorEditedFields: ["website"],
  pricingTypeSetByEditor: false,
  childrenPricingTypeSetByEditor: false,
  humanActionAt: null,
}

const editor = { id: "u1", name: "Camille" }

beforeEach(() => {
  vi.clearAllMocks()
  aiConfigured.value = false
  mockPrisma.tourinsoftChange.findMany.mockResolvedValue([])
  mockPrisma.$transaction.mockImplementation(async (operations: unknown[]) =>
    Promise.all(operations)
  )
  mockPrisma.event.update.mockResolvedValue({ slug: "canon", published: true })
  mockPrisma.event.findUniqueOrThrow.mockResolvedValue({
    editorEditedFields: ["location", "website"],
    slug: "canon",
    published: true,
  })
})

describe("planEditorSave", () => {
  const save = (
    next: Partial<TrackedValues>,
    days = { dateStart: "2027-05-21", dateEnd: "2027-05-22" }
  ) => planEditorSave({ eventId: "e1", current, next: { ...stored, ...next }, submittedDays: days })

  it("does not mark anything when the form is saved unchanged", async () => {
    // The editor turns the plain description into HTML and sends the 0,0 of no pin.
    const plan = await save({ descriptionFr: "<p>Le canon tonne.</p>" })
    expect(plan.changed).toEqual([])
    expect(plan.editorEditedFields).toEqual(["website"])
    expect(mockPrisma.tourinsoftChange.findMany).not.toHaveBeenCalled()
  })

  it("marks changed fields, dates by the day the form showed", async () => {
    const plan = await save(
      { city: "Caen-la-Mer", dateEnd: new Date("2027-05-23") },
      { dateStart: "2027-05-21", dateEnd: "2027-05-23" }
    )
    expect(plan.changed).toEqual(["city", "dateEnd"])
    expect(plan.editorEditedFields).toEqual(["website", "city", "dateEnd"])
  })

  it("reads a date stored at Paris midnight as its Paris day", async () => {
    // 22:00 UTC on 20 May is midnight on 21 May in Paris, the day the form shows.
    const parisMidnight = new Date("2027-05-20T22:00:00.000Z")
    const plan = await planEditorSave({
      eventId: "e1",
      current: { ...current, dateStart: parisMidnight },
      next: { ...stored, dateStart: parisMidnight },
      submittedDays: { dateStart: "2027-05-21", dateEnd: "2027-05-22" },
    })
    expect(plan.changed).toEqual([])
  })

  it("leaves pricing types to their locks", async () => {
    const plan = await save({ pricingType: "PAID" })
    expect(plan.changed).toEqual(["pricingType"])
    expect(plan.editorEditedFields).toEqual(["website"])
  })

  it("settles a waiting change when the editor types the Tourinsoft value", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", field: "website", upstreamValue: "https://caen.fr" },
    ])
    const plan = await save({ website: "https://caen.fr" })
    // The field follows the feed again.
    expect(plan.editorEditedFields).toEqual([])
    await plan.commit(editor)
    expect(mockPrisma.tourinsoftChange.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: expect.objectContaining({
        status: "ACCEPTED",
        resolvedById: "u1",
        resolvedByName: "Camille",
      }),
    })
  })

  it("shows the new editor value on a waiting change otherwise", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", field: "website", upstreamValue: "https://caen.fr" },
    ])
    const plan = await save({ website: "https://www.caen.fr/canon" })
    expect(plan.editorEditedFields).toEqual(["website"])
    await plan.commit(editor)
    expect(mockPrisma.tourinsoftChange.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { editorValue: "https://www.caen.fr/canon" },
    })
  })
})

describe("resolveTourinsoftChanges", () => {
  it("accepts: writes the feed value and hands the field back to the sync", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", eventId: "e1", field: "location", upstreamValue: "Abbaye" },
    ])
    const result = await resolveTourinsoftChanges(["c1"], "accept", editor)
    expect(result.count).toBe(1)
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: { location: "Abbaye", editorEditedFields: ["website"] },
      select: { slug: true, published: true },
    })
    expect(mockPrisma.tourinsoftChange.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: expect.objectContaining({ status: "ACCEPTED", resolvedByName: "Camille" }),
    })
    // Deciding is an editor's action: the event's later changes wait for a choice.
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["e1"] }, humanActionAt: null },
      data: { humanActionAt: expect.any(Date) },
    })
  })

  const feedPhotos = JSON.stringify([
    { url: "https://img.fr/b.jpg", credit: "OT", title: null },
    { url: "https://img.fr/c.jpg", credit: null, title: "Nef" },
  ])

  it("accepts photos by downloading them, the first one becoming the cover", async () => {
    uploadMock.mockImplementation(async (url: string) => `stored:${url}`)
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", eventId: "e1", field: "photos", upstreamValue: feedPhotos },
    ])
    mockPrisma.event.findUniqueOrThrow.mockResolvedValue({
      editorEditedFields: [],
      coverImage: "stored:https://img.fr/a.jpg",
      photos: [{ url: "stored:https://img.fr/a.jpg" }],
    })
    await resolveTourinsoftChanges(["c1"], "accept", editor)
    expect(mockPrisma.event.update.mock.calls[0][0].data).toEqual({
      editorEditedFields: [],
      photos: {
        deleteMany: {},
        create: [
          {
            url: "stored:https://img.fr/b.jpg",
            sourceUrl: "https://img.fr/b.jpg",
            credit: "OT",
            title: null,
            order: 1,
          },
          {
            url: "stored:https://img.fr/c.jpg",
            sourceUrl: "https://img.fr/c.jpg",
            credit: null,
            title: "Nef",
            order: 2,
          },
        ],
      },
      coverImage: "stored:https://img.fr/b.jpg",
      coverImageAltFr: null,
      coverImageAltEn: null,
    })
  })

  it("leaves the change open when no photo could be downloaded", async () => {
    uploadMock.mockRejectedValue(new Error("404"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", eventId: "e1", field: "photos", upstreamValue: feedPhotos },
    ])
    const result = await resolveTourinsoftChanges(["c1"], "accept", editor)
    expect(result).toMatchObject({ count: 0, failed: 1 })
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
    expect(mockPrisma.tourinsoftChange.update).not.toHaveBeenCalled()
  })

  it("accepts a title like a fresh import, with a new English copy", async () => {
    aiConfigured.value = true
    translateMock.mockResolvedValue("Cannon 2027")
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", eventId: "e1", field: "titleFr", upstreamValue: "Canon 2027" },
    ])
    await resolveTourinsoftChanges(["c1"], "accept", editor)
    expect(mockPrisma.event.update.mock.calls[0][0].data).toMatchObject({
      titleFr: "Canon 2027",
      sourceTitleFr: "Canon 2027",
      textsCorrectedAt: null,
      titleEn: "Cannon 2027",
    })
  })

  it("accepts a pricing type by lifting the editor's lock", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", eventId: "e1", field: "pricingType", upstreamValue: "FREE" },
    ])
    await resolveTourinsoftChanges(["c1"], "accept", editor)
    expect(mockPrisma.event.update.mock.calls[0][0].data).toEqual({
      pricingType: "FREE",
      pricingTypeSetByEditor: false,
    })
  })

  it("accepts dates and pins in their stored form", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", eventId: "e1", field: "dateEnd", upstreamValue: "2027-05-23" },
      { id: "c2", eventId: "e1", field: "coordinates", upstreamValue: "49.2, -0.36" },
    ])
    await resolveTourinsoftChanges(["c1", "c2"], "accept", editor)
    expect(mockPrisma.event.update.mock.calls[0][0].data.dateEnd).toEqual(new Date("2027-05-23"))
    expect(mockPrisma.event.update.mock.calls[1][0].data).toMatchObject({
      latitude: 49.2,
      longitude: -0.36,
    })
  })

  it("keeps: leaves the event alone and closes the change", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", eventId: "e1", field: "location", upstreamValue: "Abbaye" },
    ])
    await resolveTourinsoftChanges(["c1"], "keep", editor)
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
    expect(mockPrisma.tourinsoftChange.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: expect.objectContaining({ status: "KEPT", resolvedById: "u1" }),
    })
  })
})

describe("markHumanAction", () => {
  it("keeps the first action's date and skips empty selections", async () => {
    const at = new Date("2026-11-30T10:00:00Z")
    await markHumanAction(["e1", "e2", "e1"], at)
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["e1", "e2"] }, humanActionAt: null },
      data: { humanActionAt: at },
    })
    mockPrisma.event.updateMany.mockClear()
    await markHumanAction([])
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled()
  })
})

describe("settleEditorValue", () => {
  it("accepts the waiting change it matches and updates the others", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([
      { id: "c1", upstreamValue: "FREE" },
      { id: "c2", upstreamValue: "PAID" },
    ])
    await settleEditorValue(["e1", "e2"], "pricingType", "FREE", { id: "u1", name: "Ed" })
    expect(mockPrisma.tourinsoftChange.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { eventId: { in: ["e1", "e2"] }, field: "pricingType", status: "PENDING" },
      })
    )
    expect(mockPrisma.tourinsoftChange.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["c1"] } },
      data: expect.objectContaining({ status: "ACCEPTED", resolvedById: "u1" }),
    })
    expect(mockPrisma.tourinsoftChange.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["c2"] } },
      data: { editorValue: "FREE" },
    })
  })
})

describe("markEditorEdited", () => {
  it("adds tracked fields once, never the pricing locks", async () => {
    await markEditorEdited("e1", ["city", "website", "pricingType", "coverImageAltFr"])
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: { editorEditedFields: ["location", "website", "city"] },
    })
  })
})
