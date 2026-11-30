import { mkdtemp, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { classifyCliFailure, cliEnvironment, JSON_INSTRUCTION, runCli } from "./process"
import { AiError, type AiProvider, type ProviderRequest, type ReportedUsage } from "./types"

// Development and test only: the provider selection never picks it in a production build.
const claudeConfig = () => ({
  bin: process.env.CLAUDE_CLI_BIN?.trim() || "claude",
  model: process.env.CLAUDE_CLI_MODEL?.trim() || "haiku",
  configDir: process.env.CLAUDE_CLI_CONFIG_DIR?.trim() || undefined,
})

type ClaudeResult = {
  type?: string
  is_error?: boolean
  result?: string
  total_cost_usd?: number
  usage?: {
    input_tokens?: number
    output_tokens?: number
    cache_read_input_tokens?: number
    cache_creation_input_tokens?: number
  }
  modelUsage?: Record<string, unknown>
}

/** The final `result` event of `claude -p --output-format stream-json`. */
export const parseClaudeResult = (
  stdout: string
): {
  text: string
  model: string | null
  usage: ReportedUsage | null
  error: string | null
} | null => {
  const lines = stdout.split("\n").filter((line) => line.trim().startsWith("{"))
  for (const line of lines.reverse()) {
    let event: ClaudeResult
    try {
      event = JSON.parse(line) as ClaudeResult
    } catch {
      continue
    }
    if (event.type !== "result") continue
    const usage = event.usage
      ? {
          // Cache writes are billed as input; reads are reported apart.
          inputTokens:
            (event.usage.input_tokens ?? 0) + (event.usage.cache_creation_input_tokens ?? 0),
          outputTokens: event.usage.output_tokens ?? 0,
          cachedTokens: event.usage.cache_read_input_tokens ?? 0,
          ...(typeof event.total_cost_usd === "number" ? { costUsd: event.total_cost_usd } : {}),
        }
      : null
    const model = Object.keys(event.modelUsage ?? {})[0] ?? null
    const text = typeof event.result === "string" ? event.result.trim() : ""
    return { text, model, usage, error: event.is_error ? text || "Claude CLI error" : null }
  }
  return null
}

const complete = async ({ system, user, json, images, signal }: ProviderRequest) => {
  const config = claudeConfig()
  const dir = await mkdtemp(path.join(os.tmpdir(), "pel-ai-"))
  try {
    const message = {
      type: "user",
      message: {
        role: "user",
        content: [
          ...images.map((image) => ({
            type: "image",
            source: {
              type: "base64",
              media_type: image.mediaType,
              data: image.data.toString("base64"),
            },
          })),
          { type: "text", text: user },
        ],
      },
    }
    const args = [
      "-p",
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--verbose",
      "--model",
      config.model,
      "--tools",
      "",
      "--strict-mcp-config",
      "--setting-sources",
      "",
      "--no-session-persistence",
      "--system-prompt",
      [system, json ? JSON_INSTRUCTION : null].filter(Boolean).join("\n\n"),
    ]
    const run = await runCli(config.bin, args, {
      input: `${JSON.stringify(message)}\n`,
      cwd: dir,
      env: cliEnvironment({ CLAUDE_CONFIG_DIR: config.configDir }),
      signal,
    })
    if (run.timedOut) throw new AiError("timeout", "Claude CLI timed out")
    const result = parseClaudeResult(run.stdout)
    if (!result) {
      throw classifyCliFailure(
        `Claude CLI exited with code ${run.code}: ${run.stderr.split("\n").slice(-3).join(" ")}`
      )
    }
    if (result.error) throw classifyCliFailure(result.error)
    if (!result.text) throw new AiError("failed", "Claude CLI returned no answer")
    return { text: result.text, model: result.model ?? config.model, usage: result.usage }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export const claudeCliProvider = (): AiProvider => ({
  name: "claude-cli",
  model: claudeConfig().model,
  complete,
})
