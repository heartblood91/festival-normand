import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const { mockRequireRole, mockChat, mockText } = vi.hoisted(() => ({
  mockRequireRole: vi.fn(),
  mockChat: vi.fn(),
  mockText: vi.fn(),
}))

vi.mock("@/lib/rbac", () => ({ requireRole: mockRequireRole }))
vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  chatCompletionWithUsage: mockChat,
  chatCompletion: mockText,
}))

import { AiError } from "@/lib/ai/client"
import {
  checkAccessibility,
  checkSEO,
  checkSpelling,
  getAiAvailability,
  proposeAltText,
} from "./ai-publish"

const usage = {
  provider: "gateway",
  model: "gpt-6.1-terra",
  promptTokens: 1,
  completionTokens: 1,
  cachedTokens: 0,
  exact: false,
  costUsd: 0,
}

const enableAi = () => {
  vi.stubEnv("AI_PROVIDER", "gateway")
  vi.stubEnv("TERRA_GATEWAY_URL", "http://10.77.0.1:39443/v1/terra")
  vi.stubEnv("AI_GATEWAY_TOKEN", "token")
}

describe("getAiAvailability", () => {
  beforeEach(() => {
    mockRequireRole.mockReset().mockResolvedValue({ id: "u", role: "EDITOR", departments: [] })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("requires an editor", async () => {
    mockRequireRole.mockRejectedValue(new Error("Unauthorized: not authenticated"))
    await expect(getAiAvailability()).rejects.toThrow("Unauthorized")
    expect(mockRequireRole).toHaveBeenCalledWith("EDITOR")
  })

  it("reports whether a provider is available, and why not only to admins", async () => {
    vi.stubEnv("AI_PROVIDER", "off")
    expect(await getAiAvailability()).toEqual({ available: false, reason: null })
    mockRequireRole.mockResolvedValueOnce({ id: "a", role: "ADMIN", departments: [] })
    expect(await getAiAvailability()).toEqual({
      available: false,
      reason: "IA désactivée par la configuration du serveur (AI_PROVIDER=off).",
    })
    enableAi()
    expect(await getAiAvailability()).toEqual({ available: true, reason: null })
  })
})

describe("proposeAltText", () => {
  beforeEach(() => {
    mockRequireRole.mockReset().mockResolvedValue({ id: "u", role: "EDITOR", departments: [] })
    mockChat.mockReset()
    enableAi()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("requires an editor before anything else", async () => {
    mockRequireRole.mockRejectedValue(new Error("Unauthorized: not authenticated"))
    await expect(proposeAltText("https://cdn.example.org/a.jpg", "")).rejects.toThrow(
      "Unauthorized"
    )
    expect(mockChat).not.toHaveBeenCalled()
  })

  it("says when no AI is available, without provider details", async () => {
    vi.stubEnv("AI_PROVIDER", "off")
    expect(await proposeAltText("https://cdn.example.org/a.jpg", "")).toEqual({
      error: "L'IA n'est pas disponible sur ce serveur.",
    })
  })

  it("never sends data: or javascript: URLs to the model", async () => {
    expect(await proposeAltText("data:image/png;base64,AAAA", "")).toEqual({
      error: "Cette image n'est pas accessible.",
    })
    expect(mockChat).not.toHaveBeenCalled()
  })

  it("sends the image with the page context and returns both languages", async () => {
    mockChat.mockResolvedValue({
      content:
        '{"fr":"« Nef de l’abbaye éclairée aux bougies. »","en":"Abbey nave lit by candles."}',
      usage,
    })
    expect(
      await proposeAltText("/media/content-1-abc.webp", "Veillée à l'abbaye de Lessay")
    ).toEqual({
      alt: "Nef de l’abbaye éclairée aux bougies.",
      altEn: "Abbey nave lit by candles.",
    })
    const [messages, options] = mockChat.mock.calls[0]
    expect(messages[1].content).toEqual([
      { type: "text", text: "Contexte de la page :\nVeillée à l'abbaye de Lessay" },
      { type: "image_url", image_url: { url: "/media/content-1-abc.webp" } },
    ])
    expect(options).toMatchObject({ feature: "alt-text", userId: "u", json: true })
  })

  it("reports a model failure in French instead of throwing", async () => {
    mockChat.mockRejectedValue(new AiError("unavailable", "quota"))
    expect(await proposeAltText("https://cdn.example.org/a.jpg", "")).toEqual({
      error:
        "L'IA est momentanément indisponible (quota atteint ou service saturé). Réessayez plus tard.",
    })
  })
})

describe("publication checks", () => {
  const checks = [
    ["checkSEO", () => checkSEO("Titre", "Texte", "fr")],
    ["checkAccessibility", () => checkAccessibility("<p>Texte</p>")],
    ["checkSpelling", () => checkSpelling("Texte", "fr")],
  ] as const

  beforeEach(() => {
    mockRequireRole.mockReset().mockResolvedValue({ id: "u", role: "EDITOR", departments: [] })
    mockText.mockReset()
    enableAi()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each(checks)("%s tells a check that did not run from a clean text", async (_name, run) => {
    mockText.mockResolvedValueOnce("[]")
    expect(await run()).toEqual([])

    mockText.mockRejectedValueOnce(new AiError("unavailable", "quota"))
    expect(await run()).toBeNull()

    mockText.mockResolvedValueOnce("Désolé, je ne peux pas répondre.")
    expect(await run()).toBeNull()
  })
})
