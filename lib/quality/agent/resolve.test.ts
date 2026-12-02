import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPrisma, mockAiConfigured, mockFromSources, mockLoadSources } = vi.hoisted(() => ({
  mockPrisma: {
    event: { findUnique: vi.fn() },
    qualityIssue: { findMany: vi.fn() },
    qualityProposal: { findMany: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
  },
  mockAiConfigured: vi.fn(),
  mockFromSources: vi.fn(),
  mockLoadSources: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  isAiConfigured: mockAiConfigured,
}))
vi.mock("@/lib/quality/agent/ai", () => ({ proposeFromSources: mockFromSources }))
vi.mock("@/lib/quality/agent/sources", () => ({ loadSources: mockLoadSources }))
vi.mock("@/lib/queries/edition", () => ({
  getEditionSettings: async () => ({ year: 2027, dateStart: "2027-05-21", dateEnd: "2027-05-23" }),
}))

import { AiError } from "@/lib/ai/client"
import { fieldHash, resolveEventProposals } from "./resolve"

const event = {
  id: "e1",
  titleFr: "Illumination de l'église",
  descriptionFr: "Visite aux chandelles.",
  location: "Église",
  city: "",
  postalCode: "14990",
  department: "CALVADOS",
  dateStart: new Date("2027-05-22T19:00:00Z"),
  dateEnd: null,
  timeStart: null,
  pricingType: "FREE",
  pricingFr: null,
  email: null,
  phone: null,
  website: "https://mairie.example.fr",
  latitude: null,
  longitude: null,
  coverImage: null,
  coverImageAltFr: null,
  tourinsoftId: null,
  textsCorrectedAt: null,
  spellingCheck: null,
  organizer: null,
}
const usage = {
  model: "google/gemini-3.5-flash-lite",
  promptTokens: 900,
  completionTokens: 60,
  costUsd: 0.0003,
}
const sources = [
  { id: "fiche", label: "Fiche de l'événement", text: "…" },
  { id: "site", label: "https://mairie.example.fr/", text: "…" },
]

const issues = (codes: string[]) => codes.map((code) => ({ key: code, code, suggestion: null }))

const created = () => mockPrisma.qualityProposal.create.mock.calls.map(([args]) => args.data)

describe("resolveEventProposals", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrisma.event.findUnique.mockResolvedValue(event)
    mockPrisma.qualityProposal.findMany.mockResolvedValue([])
    mockPrisma.$transaction.mockImplementation(async (operations: unknown[]) => operations)
    mockLoadSources.mockResolvedValue({ sources, websiteError: null })
    mockAiConfigured.mockReturnValue(true)
  })

  it("without a key, keeps the communes list proposals and leaves the rest untouched", async () => {
    mockAiConfigured.mockReturnValue(false)
    mockPrisma.qualityIssue.findMany.mockResolvedValue(issues(["CITY_MISSING", "TIME_MISSING"]))
    const result = await resolveEventProposals("e1")
    expect(mockFromSources).not.toHaveBeenCalled()
    expect(result).toMatchObject({ proposals: 1, notFound: 0, aiSkipped: 1 })
    expect(created()).toEqual([
      expect.objectContaining({
        issueKey: "CITY_MISSING",
        field: "city",
        value: "Bernières-sur-Mer",
        source: "Liste officielle des communes",
        model: null,
        baseHash: fieldHash(event as never, "city"),
      }),
    ])
  })

  it("leaves the missing cover alt to the automatic alt text pass", async () => {
    mockPrisma.event.findUnique.mockResolvedValue({ ...event, coverImage: "/media/events/a.jpg" })
    mockPrisma.qualityIssue.findMany.mockResolvedValue(issues(["COVER_ALT_MISSING"]))
    const result = await resolveEventProposals("e1")
    const searched = mockPrisma.qualityIssue.findMany.mock.calls.find(([args]) => args.where.code)
    expect(searched?.[0].where.code.in).not.toContain("COVER_ALT_MISSING")
    expect(mockFromSources).not.toHaveBeenCalled()
    expect(mockPrisma.qualityProposal.create).not.toHaveBeenCalled()
    expect(result).toMatchObject({ proposals: 0, notFound: 0, usage: [] })
  })

  it("asks the AI once per event and stores 'introuvable' with where it looked", async () => {
    mockPrisma.qualityIssue.findMany.mockResolvedValue(issues(["TIME_MISSING", "CONTACT_MISSING"]))
    mockFromSources.mockResolvedValue({
      drafts: [
        {
          field: "timeStart",
          value: "21:00",
          source: "https://mairie.example.fr/",
          sourceQuote: "à partir de 21h",
          confidence: 0.9,
          rationale: "Horaire du site.",
        },
      ],
      notFound: ["email", "phone", "website"],
      usage: [usage],
    })
    const result = await resolveEventProposals("e1", { runId: "run1" })
    expect(mockFromSources).toHaveBeenCalledTimes(1)
    expect(mockFromSources.mock.calls[0][0]).toEqual(["timeStart", "email", "phone", "website"])
    expect(result).toMatchObject({ proposals: 1, notFound: 3, usage: [usage] })
    const data = created()
    expect(data[0]).toMatchObject({
      field: "timeStart",
      value: "21:00",
      sourceQuote: "à partir de 21h",
      model: usage.model,
      runId: "run1",
    })
    expect(data[1]).toMatchObject({
      field: "email",
      value: null,
      status: "NOT_FOUND",
      source: "Fiche de l'événement · https://mairie.example.fr/",
      rationale: "Aucune source ne donne cette valeur.",
    })
  })

  it("skips what was already proposed, rejected or not found for the same value", async () => {
    mockPrisma.qualityIssue.findMany.mockResolvedValue(issues(["TIME_MISSING"]))
    mockPrisma.qualityProposal.findMany.mockResolvedValue([
      {
        id: "p1",
        issueKey: "TIME_MISSING",
        field: "timeStart",
        baseHash: fieldHash(event as never, "timeStart"),
      },
    ])
    const result = await resolveEventProposals("e1")
    expect(mockFromSources).not.toHaveBeenCalled()
    expect(result.proposals + result.notFound).toBe(0)
  })

  it("stores nothing when the AI call fails, so the next run tries again", async () => {
    mockPrisma.qualityIssue.findMany.mockResolvedValue(issues(["LOCATION_MISSING"]))
    mockFromSources.mockRejectedValue(new AiError("unavailable", "Gateway answered 503"))
    const result = await resolveEventProposals("e1")
    expect(mockPrisma.qualityProposal.create).not.toHaveBeenCalled()
    expect(result.errors).toEqual([
      "Recherche IA : L'IA est momentanément indisponible (quota atteint ou service saturé). Réessayez plus tard.",
    ])
  })

  it("leaves a title with a rule suggestion to the one-click fix", async () => {
    mockPrisma.qualityIssue.findMany.mockResolvedValue([
      { key: "TITLE_PAST_YEAR", code: "TITLE_PAST_YEAR", suggestion: "Pierres en Lumières 2027" },
    ])
    await resolveEventProposals("e1")
    expect(mockFromSources).not.toHaveBeenCalled()
  })
})
