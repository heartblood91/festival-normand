import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { openRouterProvider } from "./openrouter"
import type { ProviderRequest } from "./types"

const request: ProviderRequest = {
  system: "Sys",
  user: "hi",
  images: [{ mediaType: "image/jpeg", data: Buffer.from("jpeg"), url: "/media/a.webp" }],
  json: false,
  reasoning: "low",
  temperature: 0.3,
}

describe("openrouter provider", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("OPENROUTER_API_KEY", "test-key")
    vi.stubEnv("OPENROUTER_MODEL", "")
    vi.stubEnv("OPENROUTER_BASE_URL", "http://127.0.0.1:4010/api/v1/")
    fetchMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("sends a data URL for images and reports the billed usage", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          model: "openai/gpt-6-luna",
          choices: [{ message: { content: " ok " } }],
          usage: { prompt_tokens: 120, completion_tokens: 30, cost: 0.00042 },
        }),
        { status: 200 }
      )
    )
    const result = await openRouterProvider().complete(request)
    expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:4010/api/v1/chat/completions")
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.model).toBe("openai/gpt-6-luna")
    expect(body.max_tokens).toBe(4096)
    expect(body.reasoning).toEqual({ effort: "low" })
    expect(body.messages[1].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/)
    expect(result).toEqual({
      text: "ok",
      model: "openai/gpt-6-luna",
      usage: { inputTokens: 120, outputTokens: 30, cachedTokens: 0, costUsd: 0.00042 },
    })
  })

  it("treats exhausted credits as unavailable and other errors as failed", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 402 }))
    await expect(openRouterProvider().complete(request)).rejects.toMatchObject({
      kind: "unavailable",
    })
    fetchMock.mockResolvedValue(new Response("", { status: 400 }))
    await expect(openRouterProvider().complete(request)).rejects.toMatchObject({ kind: "failed" })
  })
})
