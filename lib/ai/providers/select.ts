import { claudeCliProvider } from "./claude-cli"
import { codexLoginExists, codexProvider } from "./codex"
import { gatewayProvider, isGatewayConfigured } from "./gateway"
import { isOpenRouterConfigured, openRouterProvider } from "./openrouter"
import type { AiProvider } from "./types"

export type ProviderChoice =
  | { provider: AiProvider; reason: null }
  | { provider: null; reason: string }

const NOTHING_CONFIGURED =
  "IA désactivée : aucun fournisseur n'est configuré sur ce serveur (OpenRouter, passerelle Terra ou connexion Codex)."

const disabled = (reason: string): ProviderChoice => ({ provider: null, reason })
const chosen = (provider: AiProvider): ProviderChoice => ({ provider, reason: null })

/**
 * Picks the AI provider for this process. Without AI_PROVIDER: OpenRouter when
 * its key is set (billed per call, the production default), else the Terra
 * gateway, else the local Codex CLI when a login exists, else no AI.
 * claude-cli is for development and tests and never runs in a production build.
 */
export const selectProvider = (): ProviderChoice => {
  const mode = (process.env.AI_PROVIDER ?? "").trim().toLowerCase()
  switch (mode) {
    case "":
    case "auto":
      if (isOpenRouterConfigured()) return chosen(openRouterProvider())
      if (isGatewayConfigured()) return chosen(gatewayProvider())
      if (codexLoginExists()) return chosen(codexProvider())
      return disabled(NOTHING_CONFIGURED)
    case "off":
    case "none":
    case "disabled":
      return disabled("IA désactivée par la configuration du serveur (AI_PROVIDER=off).")
    case "gateway":
      return isGatewayConfigured()
        ? chosen(gatewayProvider())
        : disabled(
            "IA désactivée : la passerelle Terra n'est pas configurée (TERRA_GATEWAY_URL, AI_GATEWAY_TOKEN)."
          )
    case "codex":
      return codexLoginExists()
        ? chosen(codexProvider())
        : disabled("IA désactivée : aucune connexion Codex sur ce serveur.")
    case "openrouter":
      return isOpenRouterConfigured()
        ? chosen(openRouterProvider())
        : disabled("IA désactivée : AI_PROVIDER=openrouter mais OPENROUTER_API_KEY est vide.")
    case "claude-cli":
      return process.env.NODE_ENV === "production"
        ? disabled("IA désactivée : le mode claude-cli est réservé au développement.")
        : chosen(claudeCliProvider())
    default:
      return disabled(`IA désactivée : fournisseur inconnu (AI_PROVIDER=${mode}).`)
  }
}
