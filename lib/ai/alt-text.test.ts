import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockChat } = vi.hoisted(() => ({ mockChat: vi.fn() }))

vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  chatCompletionWithUsage: mockChat,
}))

import { generateAltTexts } from "./alt-text"

const usage = {
  provider: "openrouter",
  model: "google/gemini-3.5-flash-lite",
  promptTokens: 1200,
  completionTokens: 40,
  cachedTokens: 0,
  exact: true,
  costUsd: 0.0005,
}

describe("generateAltTexts", () => {
  beforeEach(() => mockChat.mockReset())

  it("gives the model the page context and asks it to read inscriptions, not guess", async () => {
    mockChat.mockResolvedValue({
      content: '{"fr":"Mairie néogothique illuminée","en":"Neo-Gothic town hall lit up"}',
      usage,
    })
    const context = "Événement : Nuit des lumières\nLieu : Hôtel de ville\nCommune : Montville"
    const result = await generateAltTexts("/media/events/a.jpg", context, { eventId: "e1" })
    const [messages, options] = mockChat.mock.calls[0]
    expect(messages[0].content).toMatch(/inscriptions visibles/)
    expect(messages[0].content).toMatch(/Ne devine jamais le type d'un bâtiment/)
    expect(messages[0].content).toMatch(/RÉPUBLIQUE FRANÇAISE.*désignent une mairie/)
    expect(messages[0].content).toMatch(/Ne les remplace jamais par un autre nom/)
    expect(messages[0].content).toMatch(/120 caractères maximum/)
    expect(messages[0].content).toMatch(/Décris seulement ce qui est visible/)
    expect(messages[0].content).toMatch(/aucune émotion ni ambiance ressentie/)
    expect(messages[0].content).toMatch(/N'ajoute aucun fait d'histoire du lieu/)
    expect(messages[0].content).not.toMatch(/touche d'émotion/)
    expect(messages[1].content[0].text).toContain("Commune : Montville")
    expect(messages[1].content[1]).toEqual({
      type: "image_url",
      image_url: { url: "/media/events/a.jpg" },
    })
    expect(options).toMatchObject({ feature: "alt-text", eventId: "e1", json: true })
    expect(result.alt).toEqual({
      fr: "Mairie néogothique illuminée",
      en: "Neo-Gothic town hall lit up",
    })
  })

  it("keeps the alt under 125 characters", async () => {
    mockChat.mockResolvedValue({
      content: JSON.stringify({ fr: "Façade ".repeat(40), en: "Front ".repeat(40) }),
      usage,
    })
    const { alt } = await generateAltTexts("/media/events/a.jpg", "", {})
    expect(alt?.fr.length).toBeLessThanOrEqual(125)
    expect(alt?.en.length).toBeLessThanOrEqual(125)
  })

  it("returns no alt when the answer is not JSON", async () => {
    mockChat.mockResolvedValue({ content: "Je ne sais pas", usage })
    await expect(generateAltTexts("/media/events/a.jpg", "", {})).resolves.toMatchObject({
      alt: null,
    })
  })
})
