import { describe, it, expect, vi, beforeEach } from "vitest"
import type { TourinsoftOffer } from "./types"

const {
  mockPrisma,
  translateTextMock,
  requireRoleMock,
  correctMock,
  expireNowMock,
  refreshQualityMock,
} = vi.hoisted(() => ({
  refreshQualityMock: vi.fn(),
  expireNowMock: vi.fn(),
  mockPrisma: {
    event: {
      findMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    photo: { deleteMany: vi.fn() },
    tourinsoftChange: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    syncRun: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
  translateTextMock: vi.fn(),
  requireRoleMock: vi.fn(),
  correctMock: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/storage", () => ({
  uploadImageFromUrl: vi.fn(async (url: string) => `stored:${url}`),
}))
vi.mock("@/lib/geo/geocode", () => ({ geocodeNormandyAddress: vi.fn(async () => null) }))
vi.mock("@/lib/ai/openrouter", () => ({
  isAiConfigured: () => true,
  translateText: translateTextMock,
}))
vi.mock("@/lib/ai/correct-texts", () => ({ correctImportedTexts: correctMock }))
// The cron has no session: if the sync ever goes through an auth-guarded action again, this throws.
vi.mock("@/lib/rbac", () => ({ requireRole: requireRoleMock }))
vi.mock("@/lib/revalidate-public", () => ({ expirePublicDataNow: expireNowMock }))
vi.mock("@/lib/quality/store", () => ({ refreshEventQualitySafely: refreshQualityMock }))

import { mapOffer } from "./map"
import { encodeTracked } from "./tracked-fields"
import {
  correctChangedTexts,
  ensureUniqueSlug,
  runTourinsoftSync,
  translateChangedFields,
} from "./sync"

const offer = (id: string, title: string, updated = "2026-11-01T10:00:00"): TourinsoftOffer =>
  ({
    SyndicObjectID: id,
    NomOffre: title,
    Descriptif: `Description de ${title}`,
    Insee: "14228",
    Updated: updated,
    LieuPrincipals: [{ Adresse1: "Château", Codepostal: "14000", Lieuprincipal: "CAEN" }],
    DateHorairess: [{ Datedebut: "2027-05-21T00:00:00", Datefin: "2027-05-21T00:00:00" }],
    GmapLatitude: "49.18",
    GmapLongitude: "-0.37",
  }) as TourinsoftOffer

describe("tourinsoft sync", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireRoleMock.mockRejectedValue(new Error("Unauthorized: not authenticated"))
    translateTextMock.mockImplementation(async (text: string) => `EN ${text}`)
    correctMock.mockImplementation(async (texts: { title: string; description: string }) => texts)
    mockPrisma.syncRun.findFirst.mockResolvedValue(null)
    mockPrisma.syncRun.create.mockResolvedValue({ id: "run-1" })
    mockPrisma.syncRun.update.mockResolvedValue({})
    mockPrisma.event.findMany.mockResolvedValue([])
    mockPrisma.event.create.mockResolvedValue({ id: "new-1" })
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([])
  })

  it("creates unknown offers with EN translations and no session", async () => {
    const result = await runTourinsoftSync({
      trigger: "cli",
      fetchOffers: async () => [offer("FMA1", "Lumières de Pontécoulant")],
    })

    expect(result).toMatchObject({ status: "SUCCESS", stats: { created: 1, failed: 0 } })
    const data = mockPrisma.event.create.mock.calls[0][0].data
    expect(data).toMatchObject({
      tourinsoftId: "FMA1",
      titleEn: "EN Lumières de Pontécoulant",
      published: true,
      slug: "lumieres-de-pontecoulant",
    })
    expect(requireRoleMock).not.toHaveBeenCalled()
    expect(mockPrisma.syncRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SUCCESS", created: 1 }) })
    )
    // The new event shows on cached pages right away.
    expect(expireNowMock).toHaveBeenCalledWith("events")
    expect(refreshQualityMock).toHaveBeenCalledWith("new-1")
  })

  it("never overlaps a live run", async () => {
    mockPrisma.syncRun.findFirst.mockResolvedValue({ id: "running" })
    const fetchOffers = vi.fn()
    const result = await runTourinsoftSync({ trigger: "scheduler", fetchOffers })
    expect(result).toEqual({ status: "skipped", reason: "already-running" })
    expect(fetchOffers).not.toHaveBeenCalled()
  })

  it("records a failed run when the feed is unreachable", async () => {
    const result = await runTourinsoftSync({
      trigger: "cron",
      fetchOffers: async () => {
        throw new Error("Tourinsoft syndication error: 503")
      },
    })
    expect(result).toMatchObject({ status: "FAILED", error: "Tourinsoft syndication error: 503" })
    expect(mockPrisma.syncRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "FAILED" }) })
    )
  })

  type Locks = { pricingTypeSetByEditor?: boolean; childrenPricingTypeSetByEditor?: boolean }

  // The stored event as the previous sync left it: the feed's values, untouched.
  const storedEvent = (source: TourinsoftOffer, changes: Record<string, unknown> = {}) => {
    const { photos: _photos, slug: _slug, ...mapped } = mapOffer(source)
    return {
      id: "e1",
      ...mapped,
      titleEn: null,
      descriptionEn: null,
      pricingEn: null,
      sourceTitleFr: mapped.titleFr,
      sourceDescriptionFr: mapped.descriptionFr,
      textsCorrectedAt: null,
      editorEditedFields: [],
      pricingTypeSetByEditor: false,
      childrenPricingTypeSetByEditor: false,
      tourinsoftSnapshot: encodeTracked(mapOffer(source)),
      ...changes,
    }
  }

  const syncChangedOffer = async (
    { pricingTypeSetByEditor = false, childrenPricingTypeSetByEditor = false }: Locks = {},
    Tarifs: TourinsoftOffer["Tarifs"] = [
      { Intituletarifs: { ThesCode: "GRAT", ThesLibelle: "Gratuit" } },
    ]
  ) => {
    mockPrisma.event.findMany.mockResolvedValueOnce([
      { id: "e1", tourinsoftId: "FMA1", tourinsoftUpdatedAt: new Date("2026-10-01T00:00:00") },
    ])
    mockPrisma.event.findUniqueOrThrow.mockResolvedValue(
      storedEvent(offer("FMA1", "Canon"), {
        pricingTypeSetByEditor,
        childrenPricingTypeSetByEditor,
        pricingFr: null,
      })
    )
    mockPrisma.$transaction.mockResolvedValue([])
    await runTourinsoftSync({
      trigger: "cron",
      fetchOffers: async () => [{ ...offer("FMA1", "Canon"), Tarifs }],
    })
    return mockPrisma.event.update.mock.calls[0][0].data
  }

  const childFiveEuros = [
    {
      MinimumEuro: 5,
      MaximumEuro: 5,
      Intituletarifs: { ThesCode: "TAREN", ThesLibelle: "Tarif enfant" },
    },
  ]

  it("updates both pricing types from the feed", async () => {
    expect(await syncChangedOffer()).toMatchObject({
      pricingType: "FREE",
      childrenPricingType: "FREE",
    })
    expect(refreshQualityMock).toHaveBeenCalledWith("e1")
  })

  it("keeps a pricing type chosen by an editor", async () => {
    const data = await syncChangedOffer({ pricingTypeSetByEditor: true })
    expect(data).not.toHaveProperty("pricingType")
    expect(data).toMatchObject({ pricingFr: "Gratuit", childrenPricingType: "FREE" })
  })

  it("keeps a children's pricing type chosen by an editor, but follows the amounts", async () => {
    const data = await syncChangedOffer({ childrenPricingTypeSetByEditor: true }, childFiveEuros)
    expect(data).not.toHaveProperty("childrenPricingType")
    expect(data).toMatchObject({
      pricingType: "UNKNOWN",
      childrenPriceMin: 5,
      childrenPriceMax: 5,
    })
  })

  const unchangedOffer = (changes: Record<string, unknown> = {}) => ({
    ...storedEvent(offer("FMA1", "Canon"), changes),
    tourinsoftId: "FMA1",
    tourinsoftUpdatedAt: new Date("2026-11-02T00:00:00"),
  })

  it("skips unchanged offers and never deletes or unpublishes events", async () => {
    mockPrisma.event.findMany.mockResolvedValue([unchangedOffer()])
    const result = await runTourinsoftSync({
      trigger: "cron",
      fetchOffers: async () => [offer("FMA1", "Canon")],
    })
    expect(result).toMatchObject({ stats: { skipped: 1, created: 0, updated: 0 } })
    expect(mockPrisma.event.update).not.toHaveBeenCalled()
    expect(expireNowMock).not.toHaveBeenCalled()
  })

  it("refreshes the prices of an unchanged offer, respecting editor choices", async () => {
    mockPrisma.event.findMany.mockResolvedValue([
      unchangedOffer({ pricingType: "PAID", pricingTypeSetByEditor: true }),
    ])
    const result = await runTourinsoftSync({
      trigger: "cron",
      fetchOffers: async () => [{ ...offer("FMA1", "Canon"), Tarifs: childFiveEuros }],
    })
    expect(result).toMatchObject({ stats: { skipped: 1, updated: 0 } })
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: { childrenPricingType: "PAID", childrenPriceMin: 5, childrenPriceMax: 5 },
    })
    expect(refreshQualityMock).toHaveBeenCalledWith("e1")
  })

  it("seeds the baseline of an old event from an unchanged offer", async () => {
    mockPrisma.event.findMany.mockResolvedValue([
      unchangedOffer({ tourinsoftSnapshot: null, city: "Caen-la-Mer", titleFr: "Canon corrigé" }),
    ])
    await runTourinsoftSync({ trigger: "cron", fetchOffers: async () => [offer("FMA1", "Canon")] })
    expect(mockPrisma.event.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: {
        tourinsoftSnapshot: encodeTracked(mapOffer(offer("FMA1", "Canon"))),
        // The title differs because of proofreading, not of an editor: not marked here.
        editorEditedFields: ["city"],
      },
    })
  })
})

describe("editor-owned fields", () => {
  const changedSync = async (stored: Record<string, unknown>, upstream: TourinsoftOffer) => {
    mockPrisma.event.findMany.mockResolvedValueOnce([
      { id: "e1", tourinsoftId: "FMA1", tourinsoftUpdatedAt: new Date("2026-10-01T00:00:00") },
    ])
    mockPrisma.event.findUniqueOrThrow.mockResolvedValue(stored)
    mockPrisma.$transaction.mockResolvedValue([])
    await runTourinsoftSync({ trigger: "cron", fetchOffers: async () => [upstream] })
    return mockPrisma.event.update.mock.calls[0][0].data
  }

  const base = offer("FMA1", "Canon", "2026-10-01T00:00:00")
  const stored = (changes: Record<string, unknown> = {}) => {
    const { photos: _photos, slug: _slug, ...mapped } = mapOffer(base)
    return {
      id: "e1",
      ...mapped,
      titleEn: "EN Canon",
      descriptionEn: "EN Description de Canon",
      pricingEn: null,
      sourceTitleFr: mapped.titleFr,
      sourceDescriptionFr: mapped.descriptionFr,
      textsCorrectedAt: null,
      editorEditedFields: [],
      pricingTypeSetByEditor: false,
      childrenPricingTypeSetByEditor: false,
      tourinsoftSnapshot: encodeTracked(mapOffer(base)),
      ...changes,
    }
  }
  const moved = (changes: Partial<TourinsoftOffer>): TourinsoftOffer => ({
    ...base,
    Updated: "2026-11-05T10:00:00",
    ...changes,
  })

  beforeEach(() => {
    vi.clearAllMocks()
    translateTextMock.mockImplementation(async (text: string) => `EN ${text}`)
    correctMock.mockImplementation(async (texts: { title: string; description: string }) => texts)
    mockPrisma.syncRun.findFirst.mockResolvedValue(null)
    mockPrisma.syncRun.create.mockResolvedValue({ id: "run-1" })
    mockPrisma.syncRun.update.mockResolvedValue({})
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([])
  })

  it("keeps updating fields the editor never touched", async () => {
    const data = await changedSync(
      stored(),
      moved({
        LieuPrincipals: [{ Adresse1: "Abbaye", Codepostal: "14000", Lieuprincipal: "CAEN" }],
      })
    )
    expect(data.location).toBe("Abbaye")
    expect(mockPrisma.tourinsoftChange.create).not.toHaveBeenCalled()
  })

  it("holds an edited field and records the upstream change", async () => {
    const data = await changedSync(
      stored({ location: "Château ducal", editorEditedFields: ["location"] }),
      moved({
        LieuPrincipals: [{ Adresse1: "Abbaye", Codepostal: "14000", Lieuprincipal: "CAEN" }],
      })
    )
    expect(data.location).toBe("Château ducal")
    expect(data.tourinsoftSnapshot.location).toBe("Abbaye")
    expect(mockPrisma.tourinsoftChange.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventId: "e1",
        field: "location",
        previousValue: "Château",
        editorValue: "Château ducal",
        upstreamValue: "Abbaye",
      }),
    })
  })

  it("updates the waiting change instead of adding a second one", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([{ id: "c1", field: "location" }])
    await changedSync(
      stored({ location: "Château ducal", editorEditedFields: ["location"] }),
      moved({
        LieuPrincipals: [{ Adresse1: "Abbaye", Codepostal: "14000", Lieuprincipal: "CAEN" }],
      })
    )
    expect(mockPrisma.tourinsoftChange.create).not.toHaveBeenCalled()
    expect(mockPrisma.tourinsoftChange.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: expect.objectContaining({ editorValue: "Château ducal", upstreamValue: "Abbaye" }),
    })
  })

  it("stays quiet when only other fields changed upstream", async () => {
    const data = await changedSync(
      stored({ location: "Château ducal", editorEditedFields: ["location"] }),
      moved({ GmapLatitude: "49.19" })
    )
    expect(data.location).toBe("Château ducal")
    expect(data.latitude).toBe(49.19)
    expect(mockPrisma.tourinsoftChange.create).not.toHaveBeenCalled()
  })

  it("closes a waiting change once the editor has the feed's value", async () => {
    mockPrisma.tourinsoftChange.findMany.mockResolvedValue([{ id: "c1", field: "location" }])
    await changedSync(
      stored({ location: "Abbaye", editorEditedFields: ["location"] }),
      moved({
        LieuPrincipals: [{ Adresse1: "Abbaye", Codepostal: "14000", Lieuprincipal: "CAEN" }],
      })
    )
    expect(mockPrisma.tourinsoftChange.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: expect.objectContaining({
        status: "ACCEPTED",
        resolvedByName: "Synchronisation Tourinsoft",
      }),
    })
  })

  it("keeps an edited title and its English copy, and moves the source on", async () => {
    const data = await changedSync(
      stored({ titleFr: "Le canon de Caen", editorEditedFields: ["titleFr"] }),
      moved({ NomOffre: "Canon 2027" })
    )
    expect(data).toMatchObject({ titleFr: "Le canon de Caen", sourceTitleFr: "Canon 2027" })
    expect(data).not.toHaveProperty("titleEn")
    expect(correctMock).not.toHaveBeenCalled()
    expect(mockPrisma.tourinsoftChange.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        field: "titleFr",
        editorValue: "Le canon de Caen",
        upstreamValue: "Canon 2027",
      }),
    })
  })

  it("asks instead of overwriting fields without a baseline", async () => {
    const data = await changedSync(
      stored({ tourinsoftSnapshot: null, city: "Caen-la-Mer" }),
      moved({ GmapLatitude: "49.19" })
    )
    // Before the first baseline, a difference may be an old local edit: nothing is lost.
    expect(data).toMatchObject({ city: "Caen-la-Mer", latitude: 49.18 })
    const fields = mockPrisma.tourinsoftChange.create.mock.calls.map((call) => call[0].data.field)
    expect(fields).toEqual(["city", "coordinates"])
    expect(mockPrisma.tourinsoftChange.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ field: "city", previousValue: null, upstreamValue: "Caen" }),
    })
  })

  it("records a pricing change against an editor's lock", async () => {
    const data = await changedSync(
      stored({ pricingType: "PAID", pricingTypeSetByEditor: true }),
      moved({ Tarifs: [{ Intituletarifs: { ThesCode: "GRAT", ThesLibelle: "Gratuit" } }] })
    )
    expect(data).not.toHaveProperty("pricingType")
    expect(mockPrisma.tourinsoftChange.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        field: "pricingType",
        editorValue: "PAID",
        upstreamValue: "FREE",
      }),
    })
  })
})

describe("imported text correction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    translateTextMock.mockImplementation(async (text: string) => `EN ${text}`)
    mockPrisma.syncRun.findFirst.mockResolvedValue(null)
    mockPrisma.syncRun.create.mockResolvedValue({ id: "run-1" })
    mockPrisma.syncRun.update.mockResolvedValue({})
    mockPrisma.event.findMany.mockResolvedValue([])
    mockPrisma.event.create.mockResolvedValue({})
  })

  it("publishes the corrected text, keeps the source and translates the correction", async () => {
    correctMock.mockResolvedValue({ title: "Visite du château", description: "Une visite." })
    await runTourinsoftSync({
      trigger: "cli",
      fetchOffers: async () => [offer("FMA1", "VISITE DU CHATEAU")],
    })
    const data = mockPrisma.event.create.mock.calls[0][0].data
    expect(data).toMatchObject({
      titleFr: "Visite du château",
      descriptionFr: "Une visite.",
      sourceTitleFr: "VISITE DU CHATEAU",
      sourceDescriptionFr: "Description de VISITE DU CHATEAU",
      titleEn: "EN Visite du château",
    })
    expect(data.textsCorrectedAt).toBeInstanceOf(Date)
  })

  it("keeps the current copy while the source is unchanged", async () => {
    const current = {
      titleFr: "Visite du château (relue)",
      descriptionFr: "Relue.",
      sourceTitleFr: "VISITE",
      sourceDescriptionFr: "brut",
      textsCorrectedAt: new Date("2026-11-01"),
    }
    const result = await correctChangedTexts({ titleFr: "VISITE", descriptionFr: "brut" }, current)
    expect(result).toEqual(current)
    expect(correctMock).not.toHaveBeenCalled()
  })

  it("re-corrects when the source changes", async () => {
    correctMock.mockResolvedValue({ title: "Nouveau titre", description: "Nouveau texte." })
    const result = await correctChangedTexts(
      { titleFr: "NOUVEAU TITRE", descriptionFr: "nouveau texte" },
      {
        titleFr: "Ancien",
        descriptionFr: "Ancien.",
        sourceTitleFr: "ANCIEN",
        sourceDescriptionFr: "ancien",
        textsCorrectedAt: new Date("2026-11-01"),
      }
    )
    expect(result).toMatchObject({ titleFr: "Nouveau titre", sourceTitleFr: "NOUVEAU TITRE" })
  })

  it("falls back to the raw text and stays pending when the model fails", async () => {
    correctMock.mockRejectedValue(new Error("OpenRouter API error: 502"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await correctChangedTexts({ titleFr: "BRUT", descriptionFr: "brut" }, null)
    expect(result).toEqual({
      titleFr: "BRUT",
      descriptionFr: "brut",
      sourceTitleFr: "BRUT",
      sourceDescriptionFr: "brut",
      textsCorrectedAt: null,
    })
  })

  it("does not call the model when AI is off for the import", async () => {
    const result = await correctChangedTexts({ titleFr: "BRUT", descriptionFr: "" }, null, {
      useAi: false,
    })
    expect(result.textsCorrectedAt).toBeNull()
    expect(correctMock).not.toHaveBeenCalled()
  })
})

describe("translateChangedFields", () => {
  beforeEach(() => {
    translateTextMock.mockImplementation(async (text: string) => `EN ${text}`)
  })

  it("keeps manual EN when the French source did not change", async () => {
    const result = await translateChangedFields(
      { titleFr: "Canon", descriptionFr: "Nouvelle description", pricingFr: null },
      {
        titleFr: "Canon",
        titleEn: "Canon castle (edited)",
        descriptionFr: "Ancienne description",
        descriptionEn: "Old",
        pricingFr: null,
        pricingEn: null,
      }
    )
    expect(result).not.toHaveProperty("titleEn")
    expect(result.descriptionEn).toBe("EN Nouvelle description")
  })
})

describe("ensureUniqueSlug", () => {
  it("suffixes taken slugs", async () => {
    mockPrisma.event.findMany.mockResolvedValue([{ slug: "visite" }, { slug: "visite-2" }])
    await expect(ensureUniqueSlug("visite")).resolves.toBe("visite-3")
  })

  it("keeps a free slug", async () => {
    mockPrisma.event.findMany.mockResolvedValue([{ slug: "visite-nocturne" }])
    await expect(ensureUniqueSlug("visite")).resolves.toBe("visite")
  })
})
