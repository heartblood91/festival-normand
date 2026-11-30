import { aiTimeoutMs } from "./process"
import { AiError, type AiProvider, type ProviderRequest, type ReportedUsage } from "./types"

/** The gateway pins the model; the app cannot choose another one. */
export const GATEWAY_MODEL = "gpt-6.1-terra"

export const isGatewayConfigured = () =>
  Boolean(process.env.TERRA_GATEWAY_URL?.trim() && process.env.AI_GATEWAY_TOKEN?.trim())

type GatewayAnswer = {
  text?: unknown
  usage?: { input_tokens?: unknown; output_tokens?: unknown; cached_input_tokens?: unknown }
}

const count = (value: unknown) => (typeof value === "number" && value >= 0 ? Math.round(value) : 0)

// A gateway that reports Codex usage gets exact numbers; otherwise the caller estimates.
const readUsage = (usage: GatewayAnswer["usage"]): ReportedUsage | null =>
  usage && typeof usage === "object"
    ? {
        inputTokens: count(usage.input_tokens),
        outputTokens: count(usage.output_tokens),
        cachedTokens: count(usage.cached_input_tokens),
      }
    : null

const statusKind = (status: number) =>
  [429, 503].includes(status)
    ? "unavailable"
    : status === 504
      ? "timeout"
      : // A gateway that does not handle images yet refuses the unknown field.
        [400, 413, 415, 422].includes(status)
        ? "unsupported"
        : "failed"

const request = async ({ system, user, json, reasoning, images, signal }: ProviderRequest) => {
  const timeout = AbortSignal.timeout(aiTimeoutMs())
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  const body = {
    system,
    user,
    json,
    reasoning,
    // Inline base64: the gateway cannot reach the app's private storage.
    ...(images.length > 0
      ? {
          images: images.map((image) => ({
            mediaType: image.mediaType,
            data: image.data.toString("base64"),
          })),
        }
      : {}),
  }
  try {
    const response = await fetch((process.env.TERRA_GATEWAY_URL ?? "").trim(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${(process.env.AI_GATEWAY_TOKEN ?? "").trim()}`,
      },
      body: JSON.stringify(body),
      signal: combined,
      redirect: "error",
    })
    if (!response.ok) {
      const kind =
        images.length === 0 && statusKind(response.status) === "unsupported"
          ? "failed"
          : statusKind(response.status)
      throw new AiError(kind, `AI gateway error: ${response.status}`)
    }
    const data = (await response.json().catch(() => {
      throw new AiError("failed", "Invalid AI gateway response")
    })) as GatewayAnswer
    if (!data || typeof data.text !== "string")
      throw new AiError("failed", "Invalid AI gateway response")
    return { text: data.text.trim(), model: GATEWAY_MODEL, usage: readUsage(data.usage) }
  } catch (error) {
    if (error instanceof AiError) throw error
    if (signal?.aborted) throw new AiError("failed", "AI request cancelled")
    if (timeout.aborted) throw new AiError("timeout", "AI gateway timed out")
    throw new AiError("unavailable", "AI gateway unavailable")
  }
}

export const gatewayProvider = (): AiProvider => ({
  name: "gateway",
  model: GATEWAY_MODEL,
  complete: request,
})
