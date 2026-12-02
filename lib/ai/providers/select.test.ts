import { mkdtempSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import { selectProvider } from "./select"

const login = path.join(mkdtempSync(path.join(os.tmpdir(), "pel-select-")), "auth.json")
writeFileSync(login, "{}")

const choose = () => {
  const choice = selectProvider()
  return choice.provider ? choice.provider.name : choice.reason
}

describe("selectProvider", () => {
  beforeEach(() => {
    vi.stubEnv("AI_PROVIDER", "")
    vi.stubEnv("TERRA_GATEWAY_URL", "")
    vi.stubEnv("AI_GATEWAY_TOKEN", "")
    vi.stubEnv("OPENROUTER_API_KEY", "")
    vi.stubEnv("OPENROUTER_MODEL", "")
    vi.stubEnv("CODEX_AUTH_SOURCE", "/nonexistent/auth.json")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("prefers the gateway when both its URL and token are set", () => {
    vi.stubEnv("CODEX_AUTH_SOURCE", login)
    vi.stubEnv("TERRA_GATEWAY_URL", "http://10.77.0.1:39443/v1/terra")
    expect(choose()).toBe("codex")
    vi.stubEnv("AI_GATEWAY_TOKEN", "token")
    expect(choose()).toBe("gateway")
    expect(selectProvider().provider?.model).toBe("gpt-6.1-terra")
  })

  it("falls back to the local Codex CLI only when a login exists", () => {
    expect(choose()).toMatch(/aucun fournisseur/)
    vi.stubEnv("CODEX_AUTH_SOURCE", login)
    expect(choose()).toBe("codex")
  })

  it("prefers OpenRouter over the gateway and Codex as soon as its key is set", () => {
    vi.stubEnv("CODEX_AUTH_SOURCE", login)
    vi.stubEnv("TERRA_GATEWAY_URL", "http://10.77.0.1:39443/v1/terra")
    vi.stubEnv("AI_GATEWAY_TOKEN", "token")
    expect(choose()).toBe("gateway")
    vi.stubEnv("OPENROUTER_API_KEY", "sk-or-test")
    expect(choose()).toBe("openrouter")
    expect(selectProvider().provider?.model).toBe("google/gemini-3.5-flash-lite")
    vi.stubEnv("OPENROUTER_MODEL", "google/gemini-3.1-flash-lite")
    expect(selectProvider().provider?.model).toBe("google/gemini-3.1-flash-lite")
  })

  it("lets an explicit AI_PROVIDER win over the OpenRouter default", () => {
    vi.stubEnv("OPENROUTER_API_KEY", "sk-or-test")
    vi.stubEnv("CODEX_AUTH_SOURCE", login)
    vi.stubEnv("AI_PROVIDER", "codex")
    expect(choose()).toBe("codex")
    vi.stubEnv("AI_PROVIDER", "off")
    expect(choose()).toMatch(/AI_PROVIDER=off/)
    vi.stubEnv("AI_PROVIDER", "openrouter")
    expect(choose()).toBe("openrouter")
    vi.stubEnv("OPENROUTER_API_KEY", "")
    expect(choose()).toMatch(/OPENROUTER_API_KEY est vide/)
  })

  it("keeps claude-cli out of production builds", () => {
    vi.stubEnv("AI_PROVIDER", "claude-cli")
    vi.stubEnv("NODE_ENV", "development")
    expect(choose()).toBe("claude-cli")
    vi.stubEnv("NODE_ENV", "production")
    expect(choose()).toMatch(/réservé au développement/)
  })

  it("explains forced providers that are not configured, and AI_PROVIDER=off", () => {
    vi.stubEnv("AI_PROVIDER", "gateway")
    expect(choose()).toMatch(/passerelle Terra n'est pas configurée/)
    vi.stubEnv("AI_PROVIDER", "codex")
    expect(choose()).toMatch(/aucune connexion Codex/)
    vi.stubEnv("AI_PROVIDER", "off")
    expect(choose()).toMatch(/AI_PROVIDER=off/)
    vi.stubEnv("AI_PROVIDER", "mistral")
    expect(choose()).toMatch(/fournisseur inconnu/)
  })
})
