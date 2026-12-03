import {
  chmodSync,
  rmSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from "vitest"
import { codexProvider, parseCodexEvents } from "./codex"
import type { ProviderRequest } from "./types"

// A stand-in for `codex exec --json`: it answers from the prompt and writes
// down what it received, so the test can check arguments and environment.
const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("fs")
const path = require("path")
const args = process.argv.slice(2)
let prompt = ""
process.stdin.on("data", (chunk) => (prompt += chunk))
process.stdin.on("end", () => {
  fs.writeFileSync(path.join(process.env.CODEX_HOME, "last-call.json"), JSON.stringify({ args, env: process.env, prompt }))
  const emit = (event) => process.stdout.write(JSON.stringify(event) + "\\n")
  emit({ type: "thread.started", thread_id: "t" })
  if (prompt.includes("OUT_OF_CREDITS")) {
    emit({ type: "turn.failed", error: { message: "Your workspace is out of credits. Add credits to continue." } })
    process.exit(1)
  }
  if (prompt.includes("CRASH")) {
    process.stderr.write("panic: something broke\\n")
    process.exit(2)
  }
  fs.writeFileSync(args[args.indexOf("--output-last-message") + 1], " {\\"ok\\":true} ")
  emit({ type: "turn.completed", usage: { input_tokens: 1200, cached_input_tokens: 200, output_tokens: 40 } })
})
`

const request = (overrides: Partial<ProviderRequest> = {}): ProviderRequest => ({
  system: "Tu relis.",
  user: "Texte",
  images: [],
  json: true,
  reasoning: "low",
  temperature: 0,
  ...overrides,
})

describe("codex provider", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "pel-codex-test-"))
  const bin = path.join(dir, "codex")
  const auth = path.join(dir, "auth.json")
  const home = path.join(dir, "home")
  writeFileSync(bin, FAKE_CODEX)
  chmodSync(bin, 0o755)
  writeFileSync(auth, "{}")
  const lastCall = () => JSON.parse(readFileSync(path.join(home, "last-call.json"), "utf8"))

  beforeEach(() => {
    vi.stubEnv("CODEX_BIN", bin)
    vi.stubEnv("CODEX_AUTH_SOURCE", auth)
    vi.stubEnv("CODEX_HOME_DIR", home)
    vi.stubEnv("CODEX_MODEL", "")
    vi.stubEnv("DATABASE_URL", "postgresql://secret@db/app")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it("runs read-only in an isolated home with the login linked, and returns the exact usage", async () => {
    const result = await codexProvider().complete(request())
    expect(result).toEqual({
      text: '{"ok":true}',
      model: "gpt-6.1-terra",
      usage: { inputTokens: 1200, outputTokens: 40, cachedTokens: 200 },
    })
    const call = lastCall()
    expect(call.args).toEqual(
      expect.arrayContaining([
        "exec",
        "--json",
        "--ephemeral",
        "--ignore-user-config",
        "--sandbox",
        "read-only",
      ])
    )
    // config.toml is skipped by --ignore-user-config: the lockdown must be on the command line.
    for (const feature of ["shell_tool", "unified_exec", "browser_use", "computer_use", "apps"]) {
      expect(call.args).toContain(`features.${feature}=false`)
    }
    expect(call.prompt).toContain("Réponds uniquement avec l'objet JSON demandé")
    expect(call.env.DATABASE_URL).toBeUndefined()
    expect(call.env.CODEX_HOME).toBe(home)
    expect(lstatSync(path.join(home, "auth.json")).isSymbolicLink()).toBe(true)
    expect(readFileSync(path.join(home, "config.toml"), "utf8")).toContain(
      'default_permissions = "read-only"'
    )
  })

  it("passes images as files with --image and removes them afterwards", async () => {
    const image = { mediaType: "image/jpeg", data: Buffer.from("jpeg"), url: "/media/a.webp" }
    await codexProvider().complete(request({ images: [image] }))
    const { args } = lastCall()
    const file = args[args.indexOf("--image") + 1]
    expect(file).toMatch(/image-0\.jpg$/)
    expect(existsSync(file)).toBe(false)
  })

  it("maps an exhausted workspace to unavailable and a crash to failed", async () => {
    await expect(
      codexProvider().complete(request({ user: "OUT_OF_CREDITS" }))
    ).rejects.toMatchObject({
      kind: "unavailable",
    })
    await expect(codexProvider().complete(request({ user: "CRASH" }))).rejects.toMatchObject({
      kind: "failed",
      message: expect.stringContaining("panic: something broke"),
    })
  })

  it("is unavailable when the binary is missing", async () => {
    vi.stubEnv("CODEX_BIN", path.join(dir, "missing-codex"))
    await expect(codexProvider().complete(request())).rejects.toMatchObject({ kind: "unavailable" })
  })

  it("never replaces an unexpected auth.json in its home", async () => {
    const other = path.join(dir, "other-home")
    vi.stubEnv("CODEX_HOME_DIR", other)
    await codexProvider().complete(request())
    writeFileSync(auth.replace("auth.json", "elsewhere.json"), "{}")
    vi.stubEnv("CODEX_AUTH_SOURCE", auth.replace("auth.json", "elsewhere.json"))
    await expect(codexProvider().complete(request())).rejects.toMatchObject({ kind: "unavailable" })
  })
})

describe("parseCodexEvents", () => {
  it("reads the usage of the completed turn and ignores other lines", () => {
    const stdout = [
      "warning: not json",
      JSON.stringify({ type: "turn.started" }),
      JSON.stringify({ type: "turn.completed", usage: { input_tokens: 5, output_tokens: 1 } }),
    ].join("\n")
    expect(parseCodexEvents(stdout)).toEqual({
      usage: { inputTokens: 5, outputTokens: 1, cachedTokens: 0 },
      failure: null,
    })
  })

  it("reports the failure message of a failed turn", () => {
    const stdout = JSON.stringify({
      type: "turn.failed",
      error: { message: "usage limit reached" },
    })
    expect(parseCodexEvents(stdout).failure).toBe("usage limit reached")
  })
})
