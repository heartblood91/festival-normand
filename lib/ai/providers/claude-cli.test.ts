import { chmodSync, rmSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from "vitest"
import { claudeCliProvider, parseClaudeResult } from "./claude-cli"
import type { ProviderRequest } from "./types"

const FAKE_CLAUDE = `#!/usr/bin/env node
const fs = require("fs")
let input = ""
process.stdin.on("data", (chunk) => (input += chunk))
process.stdin.on("end", () => {
  fs.writeFileSync(process.env.TMPDIR + "/claude-call.json", JSON.stringify({ args: process.argv.slice(2), env: process.env, input }))
  const message = JSON.parse(input).message
  const text = message.content.find((part) => part.type === "text").text
  const result = text === "EXPIRED"
    ? { type: "result", is_error: true, result: "Failed to authenticate: OAuth session expired" }
    : {
        type: "result",
        is_error: false,
        result: " Bonjour ",
        total_cost_usd: 0.0004,
        usage: { input_tokens: 900, cache_creation_input_tokens: 100, cache_read_input_tokens: 50, output_tokens: 30 },
        modelUsage: { "claude-haiku-5-5": {} },
      }
  process.stdout.write(JSON.stringify({ type: "system", subtype: "init" }) + "\\n" + JSON.stringify(result) + "\\n")
})
`

const request = (overrides: Partial<ProviderRequest> = {}): ProviderRequest => ({
  system: "Sys",
  user: "Salut",
  images: [],
  json: false,
  reasoning: "low",
  temperature: 0,
  ...overrides,
})

describe("claude-cli provider", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "pel-claude-test-"))
  const bin = path.join(dir, "claude")
  writeFileSync(bin, FAKE_CLAUDE)
  chmodSync(bin, 0o755)
  const lastCall = () => JSON.parse(readFileSync(path.join(dir, "claude-call.json"), "utf8"))

  beforeEach(() => {
    vi.stubEnv("CLAUDE_CLI_BIN", bin)
    vi.stubEnv("TMPDIR", dir)
    vi.stubEnv("BETTER_AUTH_SECRET", "app-secret")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it("runs without tools, MCP or saved session, and reads the exact usage and cost", async () => {
    const image = { mediaType: "image/jpeg", data: Buffer.from("jpeg"), url: "/media/a.webp" }
    const result = await claudeCliProvider().complete(request({ images: [image] }))
    expect(result).toEqual({
      text: "Bonjour",
      model: "claude-haiku-5-5",
      usage: { inputTokens: 1000, outputTokens: 30, cachedTokens: 50, costUsd: 0.0004 },
    })
    const call = lastCall()
    expect(call.args).toEqual(
      expect.arrayContaining([
        "-p",
        "--tools",
        "",
        "--strict-mcp-config",
        "--no-session-persistence",
      ])
    )
    expect(call.args[call.args.indexOf("--model") + 1]).toBe("haiku")
    expect(call.env.BETTER_AUTH_SECRET).toBeUndefined()
    const content = JSON.parse(call.input).message.content
    expect(content[0]).toEqual({
      type: "image",
      source: {
        type: "base64",
        media_type: "image/jpeg",
        data: Buffer.from("jpeg").toString("base64"),
      },
    })
  })

  it("maps an expired login to unavailable", async () => {
    await expect(claudeCliProvider().complete(request({ user: "EXPIRED" }))).rejects.toMatchObject({
      kind: "unavailable",
    })
  })
})

describe("parseClaudeResult", () => {
  it("returns null when no result event was printed", () => {
    expect(parseClaudeResult("not json\n")).toBeNull()
  })
})
