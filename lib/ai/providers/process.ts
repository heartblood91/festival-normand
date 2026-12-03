import { spawn } from "node:child_process"
import { AiError } from "./types"

const positiveInt = (value: string | undefined, fallback: number, max = 2_147_483_647) => {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback
}

/** Above the gateway's own 280 s limit so its answer, not ours, decides. */
export const aiTimeoutMs = () =>
  positiveInt(process.env.AI_TIMEOUT_MS ?? process.env.TERRA_TIMEOUT_MS, 300_000)

const maxParallel = () =>
  positiveInt(process.env.AI_MAX_PARALLEL ?? process.env.TERRA_MAX_PARALLEL, 2, 16)

let running = 0
const waiting: Array<() => void> = []

// Each call is a CLI process (or a gateway slot): cap them so a burst cannot starve the server.
export const withSlot = async <T>(task: () => Promise<T>): Promise<T> => {
  if (running >= maxParallel()) await new Promise<void>((resolve) => waiting.push(resolve))
  running += 1
  try {
    return await task()
  } finally {
    running -= 1
    waiting.shift()?.()
  }
}

/** The model never inherits the app's secrets: only these variables reach the CLI. */
export const cliEnvironment = (extra: Record<string, string | undefined>): NodeJS.ProcessEnv => {
  const env: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV ?? "production" }
  for (const key of ["HOME", "LANG", "PATH", "TMPDIR", "USER"]) {
    if (process.env[key]) env[key] = process.env[key]
  }
  for (const [key, value] of Object.entries(extra)) {
    if (value) env[key] = value
  }
  return env
}

export type CliRun = { code: number | null; stdout: string; stderr: string; timedOut: boolean }

const STDOUT_CAP = 4_000_000

/** Runs a CLI with the prompt on stdin; never rejects on a non-zero exit. */
export const runCli = (
  bin: string,
  args: string[],
  {
    input,
    cwd,
    env,
    signal,
  }: { input: string; cwd: string; env: NodeJS.ProcessEnv; signal?: AbortSignal }
) =>
  new Promise<CliRun>((resolve, reject) => {
    const child = spawn(bin, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] })
    let stdout = ""
    let stderr = ""
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill("SIGTERM")
    }, aiTimeoutMs())
    const abort = () => child.kill("SIGTERM")
    signal?.addEventListener("abort", abort, { once: true })

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < STDOUT_CAP) stdout += chunk.toString()
    })
    child.stderr.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-2000)
    })
    child.on("error", (error) => {
      clearTimeout(timer)
      signal?.removeEventListener("abort", abort)
      reject(new AiError("unavailable", `${bin} could not start: ${error.message}`))
    })
    child.on("close", (code) => {
      clearTimeout(timer)
      signal?.removeEventListener("abort", abort)
      if (signal?.aborted) return reject(new AiError("failed", "AI request cancelled"))
      resolve({ code, stdout, stderr, timedOut })
    })
    child.stdin.on("error", () => undefined)
    child.stdin.end(input)
  })

// Quota, saturation and login problems are "retry later", not bugs.
const UNAVAILABLE_PATTERN =
  /credit|quota|usage limit|rate.?limit|too many requests|overloaded|capacity|429|503|529|authenticat|oauth|log ?in|not logged|unauthori[sz]ed|401/i

export const classifyCliFailure = (message: string) =>
  new AiError(UNAVAILABLE_PATTERN.test(message) ? "unavailable" : "failed", message.slice(0, 300))

/** Instruction appended for CLI and gateway models that have no JSON mode. */
export const JSON_INSTRUCTION =
  "Réponds uniquement avec l'objet JSON demandé, sans texte avant ni après."
