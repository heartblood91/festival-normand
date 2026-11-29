import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockChat } = vi.hoisted(() => ({ mockChat: vi.fn() }))

vi.mock("@/lib/ai/openrouter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/openrouter")>()),
  chatCompletionWithUsage: mockChat,
}))

import { proposeCoverAlt, proposeFromSources, readAiAnswer } from "./ai"

const sources = [
  {
    id: "fiche" as const,
    label: "Fiche de l'événement",
    text: "Titre : Illumination de l'église\nDescription : Visite aux chandelles de l'église Saint-Pierre.",
  },
  {
    id: "site" as const,
    label: "https://mairie.example.fr/agenda",
    text: "Samedi 22 mai, visite aux chandelles à partir de 21h. Entrée gratuite. Contact : mairie@example.fr",
  },
]
const context = { startDay: "2027-05-22", titleFr: "Illumination de l'église", editionYear: 2027 }
const usage = {
  model: "google/gemini-3.5-flash-lite",
  promptTokens: 900,
  completionTokens: 80,
  costUsd: 0.0002,
}

describe("readAiAnswer", () => {
  it("keeps values proven by a quote of the cited source, with that source's label", () => {
    const { drafts, notFound } = readAiAnswer(
      {
        proposals: [
          {
            field: "timeStart",
            value: "21:00",
            source: "site",
            quote: "à partir de 21h",
            confidence: 0.9,
          },
          {
            field: "pricingType",
            value: "FREE",
            source: "site",
            quote: "Entrée gratuite.",
            confidence: 1,
          },
        ],
        notFound: ["email"],
      },
      ["timeStart", "pricingType", "location"],
      sources,
      context
    )
    expect(drafts).toEqual([
      expect.objectContaining({
        field: "timeStart",
        value: "21:00",
        source: "https://mairie.example.fr/agenda",
        confidence: 0.9,
      }),
      expect.objectContaining({ field: "pricingType", value: "FREE", confidence: 0.95 }),
    ])
    expect(notFound).toEqual(["location"])
  })

  it("turns an invented quote, a wrong source or an unsupported value into 'introuvable'", () => {
    const { drafts, notFound } = readAiAnswer(
      {
        proposals: [
          { field: "timeStart", value: "20:30", source: "site", quote: "à partir de 21h" },
          {
            field: "email",
            value: "mairie@example.fr",
            source: "fiche",
            quote: "Contact : mairie@example.fr",
          },
          {
            field: "location",
            value: "Église Saint-Pierre",
            source: "site",
            quote: "dans l'église Saint-Pierre",
          },
        ],
      },
      ["timeStart", "email", "location"],
      sources,
      context
    )
    expect(drafts).toEqual([])
    expect(notFound).toEqual(["timeStart", "email", "location"])
  })

  it("only takes an end date from the organiser's website", () => {
    const answer = {
      proposals: [
        { field: "dateEnd", value: "2027-05-22", source: "fiche", quote: "Titre : Illumination" },
      ],
    }
    expect(readAiAnswer(answer, ["dateEnd"], sources, context).drafts).toEqual([])
  })
})

describe("proposeFromSources", () => {
  beforeEach(() => {
    mockChat.mockReset()
  })

  it("asks once for every field and reports the usage", async () => {
    mockChat.mockResolvedValue({
      content:
        '```json\n{"proposals":[{"field":"email","value":"mairie@example.fr","source":"site","quote":"Contact : mairie@example.fr","confidence":0.9,"rationale":"Contact du site."}],"notFound":["phone"]}\n```',
      usage,
    })
    const result = await proposeFromSources(["email", "phone"], sources, context)
    expect(mockChat).toHaveBeenCalledTimes(1)
    const [messages] = mockChat.mock.calls[0]
    expect(messages[1].content).toContain("- email :")
    expect(messages[1].content).toContain(
      '=== Source "site" (https://mairie.example.fr/agenda) ==='
    )
    expect(result.drafts).toEqual([
      expect.objectContaining({ field: "email", value: "mairie@example.fr" }),
    ])
    expect(result.notFound).toEqual(["phone"])
    expect(result.usage).toEqual([usage])
  })

  it("treats a malformed answer as nothing found", async () => {
    mockChat.mockResolvedValue({ content: "Désolé, je ne sais pas.", usage })
    const result = await proposeFromSources(["location"], sources, context)
    expect(result.drafts).toEqual([])
    expect(result.notFound).toEqual(["location"])
  })
})

describe("proposeCoverAlt", () => {
  beforeEach(() => {
    mockChat.mockReset()
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://pierresenlumieres.fr")
  })

  it("returns French and English alt text from the image", async () => {
    mockChat.mockResolvedValue({
      content:
        '{"fr":"Façade de l\'église illuminée en bleu","en":"Church front lit in blue","confidence":0.8}',
      usage,
    })
    const result = await proposeCoverAlt("/media/events/abc.jpg", "Illumination — Bayeux")
    const [messages] = mockChat.mock.calls[0]
    expect(messages[1].content[1]).toEqual({
      type: "image_url",
      image_url: { url: "https://pierresenlumieres.fr/media/events/abc.jpg" },
    })
    expect(result.draft).toMatchObject({
      field: "coverImageAltFr",
      value: "Façade de l'église illuminée en bleu",
      valueEn: "Church front lit in blue",
      source: "Image de couverture (analyse visuelle)",
    })
  })

  it("refuses an image that is not public, without calling the model", async () => {
    const result = await proposeCoverAlt("data:image/png;base64,AAAA", "Contexte")
    expect(mockChat).not.toHaveBeenCalled()
    expect(result).toEqual({ draft: null, usage: [], error: "image non accessible publiquement" })
  })
})
