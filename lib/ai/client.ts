// Single entry point for every AI feature. Not a server action: callers that are
// reachable over HTTP (server actions) must check authorization themselves.
import type { AiFeature } from "./features"
import { loadAiImage } from "./images"
import { equivalentCostUsd, estimateTokens, IMAGE_TOKEN_ESTIMATE } from "./pricing"
import { withSlot } from "./providers/process"
import { selectProvider } from "./providers/select"
import { AiError, type AiImage, type AiProviderName, type ReasoningEffort } from "./providers/types"
import { recordAiUsage, type AiUsageContext } from "./usage"

export { AiError } from "./providers/types"
export type { AiFeature } from "./features"
export type { AiUsageContext } from "./usage"

export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }

export type ChatMessage = {
  role: "system" | "user" | "assistant"
  content: string | ChatContentPart[]
}

type ChatOptions = AiUsageContext & {
  temperature?: number
  /** The answer must be a JSON object (CLI models get an explicit instruction). */
  json?: boolean
  reasoning?: ReasoningEffort
  signal?: AbortSignal
}

export type ChatUsage = {
  provider: AiProviderName
  model: string
  promptTokens: number
  completionTokens: number
  cachedTokens: number
  /** false when the provider gave no usage and the tokens are estimated. */
  exact: boolean
  /** Public API price equivalent in USD (the provider's bill when it reports one). */
  costUsd: number
}

export type AiStatus =
  | { enabled: true; provider: AiProviderName; model: string; reason: null }
  | { enabled: false; provider: null; model: null; reason: string }

export const getAiStatus = (): AiStatus => {
  const choice = selectProvider()
  return choice.provider
    ? { enabled: true, provider: choice.provider.name, model: choice.provider.model, reason: null }
    : { enabled: false, provider: null, model: null, reason: choice.reason }
}

export const isAiConfigured = (): boolean => getAiStatus().enabled

/** What editors read when there is no AI: the provider and its settings are admin matters. */
export const AI_UNAVAILABLE = "L'IA n'est pas disponible sur ce serveur."

export const getAiModel = (): string | null => getAiStatus().model

/** What an editor reads when a call did not work. */
export const describeAiError = (error: unknown): string => {
  if (!(error instanceof AiError)) return "L'IA a renvoyé une erreur."
  switch (error.kind) {
    case "disabled":
      return AI_UNAVAILABLE
    case "unavailable":
      return "L'IA est momentanément indisponible (quota atteint ou service saturé). Réessayez plus tard."
    case "unsupported":
      return "L'IA de ce serveur ne lit pas encore les images."
    case "timeout":
      return "L'IA n'a pas répondu à temps."
    default:
      return "L'IA a renvoyé une erreur."
  }
}

// The CLI and gateway providers take one system and one user text; chat
// history is flattened in order, images travel apart.
const flatten = (messages: ChatMessage[]) => {
  const system: string[] = []
  const user: string[] = []
  const imageUrls: string[] = []
  for (const message of messages) {
    const parts =
      typeof message.content === "string"
        ? [{ type: "text" as const, text: message.content }]
        : message.content
    for (const part of parts) {
      if (part.type === "image_url") imageUrls.push(part.image_url.url)
      else (message.role === "system" ? system : user).push(part.text)
    }
  }
  return { system: system.join("\n\n"), user: user.join("\n\n"), imageUrls }
}

const loadImages = async (urls: string[]): Promise<AiImage[]> => {
  try {
    return await Promise.all(urls.map(loadAiImage))
  } catch (error) {
    throw new AiError(
      "failed",
      `Image unreadable: ${error instanceof Error ? error.message : "unknown"}`
    )
  }
}

/** A completion with its token usage; every call, failed or not, lands in the register. */
export const chatCompletionWithUsage = async (
  messages: ChatMessage[],
  {
    feature,
    eventId,
    runId,
    userId,
    temperature = 0.2,
    json = false,
    reasoning = "low",
    signal,
  }: ChatOptions
): Promise<{ content: string; usage: ChatUsage }> => {
  const choice = selectProvider()
  if (!choice.provider) throw new AiError("disabled", choice.reason)
  const provider = choice.provider
  const { system, user, imageUrls } = flatten(messages)
  const context = { feature, eventId, runId, userId }
  const started = Date.now()
  const record = (entry: {
    model: string
    usage: Omit<ChatUsage, "provider" | "model">
    success: boolean
    errorKind?: string
  }) =>
    recordAiUsage({
      ...context,
      provider: provider.name,
      model: entry.model,
      inputTokens: entry.usage.promptTokens,
      outputTokens: entry.usage.completionTokens,
      cachedTokens: entry.usage.cachedTokens,
      exact: entry.usage.exact,
      costUsd: entry.usage.costUsd,
      durationMs: Date.now() - started,
      success: entry.success,
      errorKind: entry.errorKind,
    })

  try {
    const images = await loadImages(imageUrls)
    const result = await withSlot(() =>
      provider.complete({ system, user, images, json, reasoning, temperature, signal })
    )
    const counted = result.usage ?? {
      inputTokens:
        estimateTokens(system) + estimateTokens(user) + images.length * IMAGE_TOKEN_ESTIMATE,
      outputTokens: estimateTokens(result.text),
      cachedTokens: 0,
    }
    const usage: ChatUsage = {
      provider: provider.name,
      model: result.model,
      promptTokens: counted.inputTokens,
      completionTokens: counted.outputTokens,
      cachedTokens: counted.cachedTokens,
      exact: result.usage !== null,
      costUsd: result.usage?.costUsd ?? equivalentCostUsd(result.model, counted),
    }
    await record({ model: result.model, usage, success: true })
    return { content: result.text, usage }
  } catch (error) {
    const aiError = error instanceof AiError ? error : new AiError("failed", "AI call failed")
    await record({
      model: provider.model,
      usage: { promptTokens: 0, completionTokens: 0, cachedTokens: 0, exact: false, costUsd: 0 },
      success: false,
      errorKind: aiError.kind,
    })
    throw aiError
  }
}

export const chatCompletion = async (
  messages: ChatMessage[],
  options: ChatOptions
): Promise<string> => (await chatCompletionWithUsage(messages, options)).content

// Models often wrap JSON in ```json fences or add a sentence around it.
export const extractJson = <T>(text: string): T => {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = (fenced ? fenced[1] : text).trim()
  try {
    return JSON.parse(candidate) as T
  } catch {
    const start = candidate.search(/[[{]/)
    const end = Math.max(candidate.lastIndexOf("]"), candidate.lastIndexOf("}"))
    if (start === -1 || end <= start) throw new Error("No JSON found in model response")
    return JSON.parse(candidate.slice(start, end + 1)) as T
  }
}

const LANGUAGE_NAMES: Record<string, string> = { fr: "French", en: "English" }

export const translateText = async (
  text: string,
  fromLang: string,
  toLang: string,
  context: Omit<AiUsageContext, "feature"> & { feature?: AiFeature } = {}
): Promise<string> =>
  chatCompletion(
    [
      {
        role: "system",
        content: `Translate the ${LANGUAGE_NAMES[fromLang] ?? fromLang} text given by the user to ${LANGUAGE_NAMES[toLang] ?? toLang}. Keep the same formatting (markdown if present) and proper nouns of places. "Pierres en Lumières" is the festival's name: keep it in French, whatever its spelling in the text (e.g. "Pierres en lumière"), never translate it. Only return the translation, nothing else.`,
      },
      { role: "user", content: text },
    ],
    { temperature: 0.3, feature: "translation", ...context }
  )
