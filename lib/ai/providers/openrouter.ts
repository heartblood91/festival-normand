import { AiError, type AiProvider, type ProviderRequest } from "./types"

// Billed per call; the default provider as soon as OPENROUTER_API_KEY is set.
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
const DEFAULT_MODEL = "openai/gpt-6-luna"
// OpenRouter holds the worst-case price of each call against the credit until it
// ends: without a cap, a few parallel calls can exhaust a small balance (402).
// The longest answer (a corrected or translated description) stays well below.
const MAX_OUTPUT_TOKENS = 4096
const REQUEST_TIMEOUT_MS = 45_000

export const isOpenRouterConfigured = () => Boolean(process.env.OPENROUTER_API_KEY?.trim())

const openRouterModel = () => process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL

// Tests and local e2e point this at a mock server.
const chatCompletionsUrl = () =>
  `${(process.env.OPENROUTER_BASE_URL?.trim() || OPENROUTER_BASE_URL).replace(/\/$/, "")}/chat/completions`

type CompletionResponse = {
  model?: string
  choices?: { message?: { content?: string } }[]
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    cost?: number
    prompt_tokens_details?: { cached_tokens?: number }
  }
}

const complete = async ({
  system,
  user,
  images,
  reasoning,
  temperature,
  signal,
}: ProviderRequest) => {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim()
  if (!apiKey) throw new AiError("disabled", "OPENROUTER_API_KEY not configured")
  const model = openRouterModel()
  const userContent =
    images.length === 0
      ? user
      : [
          { type: "text", text: user },
          ...images.map((image) => ({
            type: "image_url",
            image_url: { url: `data:${image.mediaType};base64,${image.data.toString("base64")}` },
          })),
        ]
  const messages = [
    ...(system ? [{ role: "system", content: system }] : []),
    { role: "user", content: userContent },
  ]
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(chatCompletionsUrl(), {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: MAX_OUTPUT_TOKENS,
        reasoning: { effort: reasoning },
        usage: { include: true },
      }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch {
    if (timeout.aborted) throw new AiError("timeout", "OpenRouter timed out")
    throw new AiError("unavailable", "OpenRouter unreachable")
  }
  if (!response.ok) {
    const kind = [402, 429, 503].includes(response.status) ? "unavailable" : "failed"
    throw new AiError(kind, `OpenRouter API error: ${response.status}`)
  }
  const data = (await response.json()) as CompletionResponse
  const content = data.choices?.[0]?.message?.content
  if (typeof content !== "string") throw new AiError("failed", "OpenRouter returned no content")
  return {
    text: content.trim(),
    model: data.model ?? model,
    usage: data.usage
      ? {
          inputTokens: data.usage.prompt_tokens ?? 0,
          outputTokens: data.usage.completion_tokens ?? 0,
          cachedTokens: data.usage.prompt_tokens_details?.cached_tokens ?? 0,
          ...(typeof data.usage.cost === "number" ? { costUsd: data.usage.cost } : {}),
        }
      : null,
  }
}

export const openRouterProvider = (): AiProvider => ({
  name: "openrouter",
  model: openRouterModel(),
  complete,
})
