import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPrisma, translateMock, aiConfigured } = vi.hoisted(() => ({
  mockPrisma: {
    event: { findUniqueOrThrow: vi.fn(), update: vi.fn() },
    tourinsoftChange: { findMany: vi.fn(), update: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
  },
  translateMock: vi.fn(),
  aiConfigured: { value: false },
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/ai/openrouter", () => ({
  isAiConfigured: () => aiConfigured.value,
  translateText: translateMock,
}))

import { markEditorEdited, planEditorSave, resolveTourinsoftChanges } from "./changes"
import type { TrackedValues } from "./tracked-fields"

const stored: TrackedValues = {
  titleFr: "Canon",
  descriptionFr: "Le canon tonne.",
  location: "Château",
  city: "Caen",
  postalCode: "14000",
  department: "CALVADOS",
  latitude: 49.18,
  longitude: -0.37,
  dateStart: new Date("2027-05-21T00:00:00Z"),
  dateEnd: new Date("2027-05-22T00:00:00Z"),
  timeStart: "21:00",
  timeEnd: null,
  pricingFr: null,
  pricingType: "FREE",
  childrenPricingType: "UNKNOWN",
  organizer: null,
  email: null,
  phone: null,
  website: null,
}

const current = {
  ...stored,
  editorEditedFields: ["website"],
  pricingTypeSetByEditor: false,
  childrenPricingTypeSetByEditor: false,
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

describe("markEditorEdited", () => {
  it("adds tracked fields once, never the pricing locks", async () => {
    await markEditorEdited("e1", ["city", "website", "pricingType", "coverImageAltFr"])
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: { editorEditedFields: ["location", "website", "city"] },
    })
  })
})
