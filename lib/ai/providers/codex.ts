import { existsSync, lstatSync, mkdirSync, readlinkSync, symlinkSync, writeFileSync } from "node:fs"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { classifyCliFailure, cliEnvironment, JSON_INSTRUCTION, runCli } from "./process"
import { AiError, type AiProvider, type ProviderRequest, type ReportedUsage } from "./types"

const codexConfig = () => ({
  bin: process.env.CODEX_BIN?.trim() || "codex",
  authSource:
    process.env.CODEX_AUTH_SOURCE?.trim() || path.join(os.homedir(), ".codex", "auth.json"),
  home: process.env.CODEX_HOME_DIR?.trim() || path.join(os.tmpdir(), "pel-codex-home"),
  model: process.env.CODEX_MODEL?.trim() || "gpt-6.1-terra",
})

export const codexLoginExists = () => existsSync(codexConfig().authSource)

const MANAGED_CONFIG = `default_permissions = "read-only"
approval_policy = "never"
web_search = "disabled"
allow_login_shell = false

[analytics]
enabled = false
`

/**
 * The model only answers from the prompt: no shell (prompt injection in an
 * event text could otherwise read server files into a proposal), no browser,
 * apps, plugins or sub-agents. Passed with -c because --ignore-user-config
 * skips config.toml, and -c, unlike --disable, accepts features an older CLI
 * does not know.
 */
const DISABLED_FEATURES = [
  "shell_tool",
  "unified_exec",
  "browser_use",
  "browser_use_external",
  "computer_use",
  "in_app_browser",
  "apps",
  "plugins",
  "image_generation",
  "multi_agent",
  "hooks",
]

const LOCKDOWN_ARGS = [
  ...DISABLED_FEATURES.flatMap((feature) => ["-c", `features.${feature}=false`]),
  "-c",
  'approval_policy="never"',
  "-c",
  "allow_login_shell=false",
  "-c",
  "analytics.enabled=false",
]

// Isolated profile: our config only, the shared login linked read-only and never replaced.
const prepareCodexHome = (): string => {
  const { home: rawHome, authSource: rawAuth } = codexConfig()
  const home = path.resolve(rawHome)
  const authSource = path.resolve(rawAuth)
  const authTarget = path.join(home, "auth.json")
  if (!existsSync(authSource)) throw new AiError("unavailable", "Codex login not found")

  mkdirSync(home, { recursive: true, mode: 0o700 })
  writeFileSync(path.join(home, "config.toml"), MANAGED_CONFIG, { mode: 0o600 })
  try {
    const stat = lstatSync(authTarget)
    const linked = stat.isSymbolicLink() ? path.resolve(home, readlinkSync(authTarget)) : null
    if (linked !== authSource)
      throw new AiError("unavailable", "Unexpected auth.json in Codex home")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    symlinkSync(authSource, authTarget)
  }
  return home
}

type CodexEvent = {
  type?: string
  message?: string
  error?: { message?: string }
  usage?: { input_tokens?: number; cached_input_tokens?: number; output_tokens?: number }
}

/** Reads `codex exec --json` events: the usage of the turn, or why it failed. */
export const parseCodexEvents = (
  stdout: string
): { usage: ReportedUsage | null; failure: string | null } => {
  let usage: ReportedUsage | null = null
  let failure: string | null = null
  for (const line of stdout.split("\n")) {
    if (!line.trim().startsWith("{")) continue
    let event: CodexEvent
    try {
      event = JSON.parse(line) as CodexEvent
    } catch {
      continue
    }
    if (event.type === "turn.completed" && event.usage) {
      usage = {
        inputTokens: event.usage.input_tokens ?? 0,
        outputTokens: event.usage.output_tokens ?? 0,
        cachedTokens: event.usage.cached_input_tokens ?? 0,
      }
    } else if (event.type === "turn.failed") {
      failure = event.error?.message ?? "Codex turn failed"
    } else if (event.type === "error" && !failure) {
      failure = event.message ?? "Codex error"
    }
  }
  return { usage, failure }
}

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

const complete = async ({ system, user, json, reasoning, images, signal }: ProviderRequest) => {
  const config = codexConfig()
  const home = prepareCodexHome()
  const dir = await mkdtemp(path.join(os.tmpdir(), "pel-ai-"))
  try {
    const imageArgs: string[] = []
    for (const [index, image] of images.entries()) {
      const file = path.join(dir, `image-${index}.${EXTENSIONS[image.mediaType] ?? "jpg"}`)
      await writeFile(file, image.data)
      imageArgs.push("--image", file)
    }
    const outputPath = path.join(dir, "answer.txt")
    const args = [
      "exec",
      "--json",
      "--ephemeral",
      "--ignore-user-config",
      "--ignore-rules",
      "--skip-git-repo-check",
      "--sandbox",
      "read-only",
      "--model",
      config.model,
      "-c",
      `model_reasoning_effort=${JSON.stringify(reasoning)}`,
      "-c",
      'web_search="disabled"',
      "-c",
      'shell_environment_policy.inherit="none"',
      ...LOCKDOWN_ARGS,
      "--cd",
      dir,
      "--output-last-message",
      outputPath,
      ...imageArgs,
      "-",
    ]
    const prompt = [system, json ? JSON_INSTRUCTION : null, "---", user]
      .filter(Boolean)
      .join("\n\n")
    const run = await runCli(config.bin, args, {
      input: prompt,
      cwd: dir,
      env: cliEnvironment({ CODEX_HOME: home }),
      signal,
    })
    if (run.timedOut) throw new AiError("timeout", "Codex timed out")
    const { usage, failure } = parseCodexEvents(run.stdout)
    if (failure) throw classifyCliFailure(failure)
    if (run.code !== 0) {
      // Keep only the last lines: enough to diagnose, never the prompt.
      throw classifyCliFailure(
        `Codex exited with code ${run.code}: ${run.stderr.split("\n").slice(-3).join(" ")}`
      )
    }
    const text = (await readFile(outputPath, "utf8").catch(() => "")).trim()
    if (!text) throw new AiError("failed", "Codex returned no answer")
    return { text, model: config.model, usage }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export const codexProvider = (): AiProvider => ({
  name: "codex",
  model: codexConfig().model,
  complete,
})
