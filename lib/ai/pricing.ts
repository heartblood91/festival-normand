/**
 * Public API list prices, used to show what the AI would cost if billed per
 * token (the gateway and the CLIs run on subscriptions). OpenRouter reports the
 * real cost of each call; these prices are only its fallback when it does not.
 * USD per million tokens.
 * Read on third-party price trackers on PRICES_AS_OF: check the providers' own
 * pages before relying on them for a budget.
 */
export const PRICES_AS_OF = "2026-11-30"

type ModelPrice = {
  label: string
  match: RegExp
  input: number
  cachedInput: number
  output: number
}

export const MODEL_PRICES: ModelPrice[] = [
  { label: "GPT-6.1 Terra", match: /gpt-6\.1-terra/i, input: 1, cachedInput: 0.05, output: 5 },
  { label: "GPT-6 Luna", match: /gpt-6-luna/i, input: 0.1, cachedInput: 0.01, output: 0.5 },
  // Haiku 5.5 rates for prompts under 100K tokens, which is every call of this app.
  { label: "Claude Haiku 5.5", match: /haiku/i, input: 0.1, cachedInput: 0.01, output: 0.5 },
  { label: "Claude Sonnet 5.5", match: /sonnet/i, input: 2, cachedInput: 0.2, output: 10 },
  // OpenRouter list prices; cached input at a tenth, as Google bills it.
  {
    label: "Gemini 3.5 Flash Lite",
    match: /gemini-3\.5-flash-lite/i,
    input: 0.3,
    cachedInput: 0.03,
    output: 2.5,
  },
  {
    label: "Gemini 3.1 Flash Lite",
    match: /gemini-3\.1-flash-lite/i,
    input: 0.25,
    cachedInput: 0.025,
    output: 1.5,
  },
]

/** Indicative rate for the € columns; same date as the prices. */
export const USD_TO_EUR = 0.86

export const priceFor = (model: string) =>
  MODEL_PRICES.find((price) => price.match.test(model)) ?? null

/** Public API equivalent in USD; 0 when the model is not in the table. */
export const equivalentCostUsd = (
  model: string,
  {
    inputTokens,
    outputTokens,
    cachedTokens,
  }: { inputTokens: number; outputTokens: number; cachedTokens: number }
) => {
  const price = priceFor(model)
  if (!price) return 0
  // Providers count cached tokens inside the input total.
  const fresh = Math.max(0, inputTokens - cachedTokens)
  return (
    (fresh * price.input + cachedTokens * price.cachedInput + outputTokens * price.output) /
    1_000_000
  )
}

// About four characters per token for French and English prose.
export const estimateTokens = (text: string) => Math.ceil(text.length / 4)

/** A 1024 px image, as the vision models bill it. */
export const IMAGE_TOKEN_ESTIMATE = 800
