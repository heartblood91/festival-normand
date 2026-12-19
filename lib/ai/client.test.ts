import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const { createMock } = vi.hoisted(() => ({ createMock: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { aiUsage: { create: createMock } } }))

import {
  AiError,
  chatCompletion,
  chatCompletionWithUsage,
  describeAiError,
  extractJson,
  getAiStatus,
  translateText,
} from "./client"

const gatewayAnswer = (body: object, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

describe("AI client", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("AI_PROVIDER", "gateway")
    vi.stubEnv("TERRA_GATEWAY_URL", "http://10.77.0.1:39443/v1/terra")
    vi.stubEnv("AI_GATEWAY_TOKEN", "test-token")
    fetchMock.mockReset()
    createMock.mockReset()
    createMock.mockResolvedValue({})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("sends system and user texts to the gateway and records an estimated usage", async () => {
    fetchMock.mockResolvedValue(gatewayAnswer({ text: "  Castle by night  " }))
    const result = await chatCompletionWithUsage(
      [
        { role: "system", content: "Translate." },
        { role: "user", content: "Château de nuit" },
      ],
      { feature: "translation", eventId: "evt-1", json: true }
    )
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://10.77.0.1:39443/v1/terra")
    expect(init.headers.Authorization).toBe("Bearer test-token")
    expect(JSON.parse(init.body)).toEqual({
      system: "Translate.",
      user: "Château de nuit",
      json: true,
      reasoning: "low",
    })
    expect(result.content).toBe("Castle by night")
    expect(result.usage).toMatchObject({
      provider: "gateway",
      model: "gpt-6.1-terra",
      exact: false,
    })
    expect(result.usage.promptTokens).toBeGreaterThan(0)
    expect(createMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        feature: "translation",
        provider: "gateway",
        model: "gpt-6.1-terra",
        exact: false,
        success: true,
        eventId: "evt-1",
        runId: null,
        userId: null,
      }),
    })
  })

  it("records exact usage and its public API equivalent when the gateway reports tokens", async () => {
    fetchMock.mockResolvedValue(
      gatewayAnswer({
        text: "ok",
        usage: { input_tokens: 2000, cached_input_tokens: 1000, output_tokens: 100 },
      })
    )
    const { usage } = await chatCompletionWithUsage([{ role: "user", content: "hi" }], {
      feature: "seo-check",
    })
    // 1000 fresh × $1 + 1000 cached × $0.05 + 100 × $5, per million.
    expect(usage).toMatchObject({
      exact: true,
      promptTokens: 2000,
      cachedTokens: 1000,
      completionTokens: 100,
    })
    expect(usage.costUsd).toBeCloseTo(0.00155, 8)
  })

  it("uses OpenRouter by default once its key is set and records the billed cost", async () => {
    vi.stubEnv("AI_PROVIDER", "")
    vi.stubEnv("OPENROUTER_API_KEY", "sk-or-test")
    vi.stubEnv("OPENROUTER_MODEL", "")
    vi.stubEnv("OPENROUTER_BASE_URL", "http://127.0.0.1:4010/api/v1")
    fetchMock.mockResolvedValue(
      gatewayAnswer({
        model: "google/gemini-3.5-flash-lite",
        choices: [{ message: { content: "ok" } }],
        usage: { prompt_tokens: 1000, completion_tokens: 100, cost: 0.0123 },
      })
    )
    const { usage } = await chatCompletionWithUsage([{ role: "user", content: "hi" }], {
      feature: "seo-check",
    })
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).usage).toEqual({ include: true })
    expect(usage).toMatchObject({ provider: "openrouter", exact: true, costUsd: 0.0123 })
    expect(createMock).toHaveBeenCalledWith({
      data: expect.objectContaining({ provider: "openrouter", costUsd: 0.0123 }),
    })
  })

  it("falls back to the price grid when OpenRouter does not report a cost", async () => {
    vi.stubEnv("AI_PROVIDER", "openrouter")
    vi.stubEnv("OPENROUTER_API_KEY", "sk-or-test")
    vi.stubEnv("OPENROUTER_MODEL", "")
    vi.stubEnv("OPENROUTER_BASE_URL", "http://127.0.0.1:4010/api/v1")
    fetchMock.mockResolvedValue(
      gatewayAnswer({
        model: "google/gemini-3.5-flash-lite",
        choices: [{ message: { content: "ok" } }],
        usage: { prompt_tokens: 1000, completion_tokens: 100 },
      })
    )
    const { usage } = await chatCompletionWithUsage([{ role: "user", content: "hi" }], {
      feature: "seo-check",
    })
    // 1000 × $0.30 + 100 × $2.50, per million.
    expect(usage.costUsd).toBeCloseTo(0.00055, 8)
  })

  it("records failed calls with their kind and rethrows an AiError", async () => {
    fetchMock.mockResolvedValue(new Response("busy", { status: 429 }))
    const call = chatCompletion([{ role: "user", content: "hi" }], {
      feature: "alt-text",
      runId: "run-1",
    })
    await expect(call).rejects.toMatchObject({ name: "AiError", kind: "unavailable" })
    expect(createMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        success: false,
        errorKind: "unavailable",
        runId: "run-1",
        inputTokens: 0,
      }),
    })
  })

  it("keeps working when the register cannot be written", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    createMock.mockRejectedValue(new Error("db down"))
    fetchMock.mockResolvedValue(gatewayAnswer({ text: "ok" }))
    await expect(
      chatCompletion([{ role: "user", content: "hi" }], { feature: "seo-check" })
    ).resolves.toBe("ok")
  })

  it("refuses with the reason when no provider is configured, without calling anything", async () => {
    vi.stubEnv("AI_PROVIDER", "off")
    expect(getAiStatus()).toMatchObject({ enabled: false })
    const call = chatCompletion([{ role: "user", content: "hi" }], { feature: "translation" })
    await expect(call).rejects.toMatchObject({ kind: "disabled" })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(createMock).not.toHaveBeenCalled()
  })

  it("translates without any session (usable from the cron)", async () => {
    fetchMock.mockResolvedValue(gatewayAnswer({ text: "Castle by night" }))
    await expect(translateText("Château de nuit", "fr", "en")).resolves.toBe("Castle by night")
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.system).toContain("French text given by the user to English")
    expect(body.system).toContain(`"Pierres en Lumières" is the festival's name`)
    expect(body.user).toBe("Château de nuit")
  })

  it("explains each error kind in French", () => {
    expect(describeAiError(new AiError("unavailable", "x"))).toContain("momentanément indisponible")
    // The configuration detail is for the server logs, not for editors.
    expect(describeAiError(new AiError("disabled", "AI_PROVIDER=off"))).toBe(
      "L'IA n'est pas disponible sur ce serveur."
    )
    expect(describeAiError(new Error("boom"))).toBe("L'IA a renvoyé une erreur.")
  })
})

describe("extractJson", () => {
  it("parses fenced JSON", () => {
    expect(extractJson('```json\n[{"a":1}]\n```')).toEqual([{ a: 1 }])
  })

  it("parses JSON surrounded by prose", () => {
    expect(extractJson('Voici : {"title":"x"} merci')).toEqual({ title: "x" })
  })

  it("throws when no JSON is present", () => {
    expect(() => extractJson("rien")).toThrow()
  })
})
