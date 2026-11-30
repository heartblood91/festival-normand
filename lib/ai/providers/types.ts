export type AiProviderName = "gateway" | "codex" | "openrouter" | "claude-cli"

export type ReasoningEffort = "minimal" | "low" | "medium" | "high"

/**
 * - disabled: no provider configured, the feature explains why.
 * - unavailable: quota, saturation, login missing or expired: retry later.
 * - unsupported: the provider cannot take this request (images on a text-only gateway).
 */
export type AiErrorKind = "disabled" | "unavailable" | "unsupported" | "timeout" | "failed"

export class AiError extends Error {
  kind: AiErrorKind

  constructor(kind: AiErrorKind, message: string) {
    super(message)
    this.name = "AiError"
    this.kind = kind
  }
}

/** An image already downloaded and normalised, ready to send inline. */
export type AiImage = { mediaType: string; data: Buffer; url: string }

export type ProviderRequest = {
  system: string
  user: string
  images: AiImage[]
  json: boolean
  reasoning: ReasoningEffort
  temperature: number
  signal?: AbortSignal
}

/** Tokens as reported by the provider; costUsd only when it bills it itself. */
export type ReportedUsage = {
  inputTokens: number
  outputTokens: number
  cachedTokens: number
  costUsd?: number
}

export type ProviderResult = { text: string; model: string; usage: ReportedUsage | null }

export type AiProvider = {
  name: AiProviderName
  model: string
  complete: (request: ProviderRequest) => Promise<ProviderResult>
}
