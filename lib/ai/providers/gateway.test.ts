import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { gatewayProvider } from "./gateway"
import type { ProviderRequest } from "./types"

const request = (overrides: Partial<ProviderRequest> = {}): ProviderRequest => ({
  system: "sys",
  user: "user",
  images: [],
  json: false,
  reasoning: "low",
  temperature: 0,
  ...overrides,
})

const image = { mediaType: "image/jpeg", data: Buffer.from("jpeg-bytes"), url: "/media/a.webp" }

describe("gateway provider", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("TERRA_GATEWAY_URL", "http://10.77.0.1:39443/v1/terra")
    vi.stubEnv("AI_GATEWAY_TOKEN", "test-token")
    fetchMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it.each([
    [429, "unavailable"],
    [503, "unavailable"],
    [504, "timeout"],
    [500, "failed"],
    [401, "failed"],
    [400, "failed"],
  ])("maps HTTP %i to %s", async (status, kind) => {
    fetchMock.mockResolvedValue(new Response("", { status }))
    await expect(gatewayProvider().complete(request())).rejects.toMatchObject({ kind })
  })

  it("refuses redirects and treats network errors as unavailable", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"))
    await expect(gatewayProvider().complete(request())).rejects.toMatchObject({
      kind: "unavailable",
    })
    expect(fetchMock.mock.calls[0][1].redirect).toBe("error")
  })

  it("rejects an answer without text", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ answer: "x" }), { status: 200 }))
    await expect(gatewayProvider().complete(request())).rejects.toMatchObject({ kind: "failed" })
  })

  it("sends images inline and reports a gateway without vision as unsupported", async () => {
    fetchMock.mockResolvedValue(new Response("unknown field images", { status: 422 }))
    await expect(gatewayProvider().complete(request({ images: [image] }))).rejects.toMatchObject({
      kind: "unsupported",
    })
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.images).toEqual([
      { mediaType: "image/jpeg", data: Buffer.from("jpeg-bytes").toString("base64") },
    ])
  })

  it("reads the usage when the gateway reports it", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ text: " ok ", usage: { input_tokens: 10, output_tokens: 2 } }),
        { status: 200 }
      )
    )
    await expect(gatewayProvider().complete(request())).resolves.toEqual({
      text: "ok",
      model: "gpt-6.1-terra",
      usage: { inputTokens: 10, outputTokens: 2, cachedTokens: 0 },
    })
  })
})
