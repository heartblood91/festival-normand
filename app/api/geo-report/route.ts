import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createRateLimiter, proxiedClientIp } from "@/lib/rate-limit"
import { GEO_OUTCOMES, GEO_PERMISSIONS, GEO_SOURCES, MESSAGE_MAX_LENGTH } from "@/lib/geo/report"
import { browserFamily, osFamily, recordGeoReport } from "@/lib/geo/geo-reports"

// Public on purpose: visitors' browsers report whether locating them worked (no position,
// no address kept). Only a daily counter is stored; failures are also logged for ops.
const MAX_BODY_BYTES = 1_024

const reportSchema = z.object({
  source: z.enum(GEO_SOURCES),
  outcome: z.enum(GEO_OUTCOMES),
  permission: z.enum(GEO_PERMISSIONS).catch("unknown"),
  durationMs: z.number().int().min(0).max(600_000).optional(),
  message: z.string().max(MESSAGE_MAX_LENGTH).optional(),
})

// A visitor tries a few times at most: this only stops someone from filling the table.
const isRateLimited = createRateLimiter({ name: "geo-report", windowMs: 10 * 60_000, max: 20 })

const SUCCESS = new Set(["ok", "ok-retry"])

const status = (code: number) => new NextResponse(null, { status: code })

/** The body as text, or null past MAX_BODY_BYTES (Content-Length is not always sent). */
const readCapped = async (request: NextRequest): Promise<string | null> => {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return null
  const reader = request.body?.getReader()
  if (!reader) return ""
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString("utf8")
}

// Browser wording only, on one line, without control characters.
const printable = (text: string | undefined) =>
  text?.replace(/[^\P{C}]+/gu, " ").trim() || undefined

export const POST = async (request: NextRequest) => {
  // Browsers send it from our pages only; other sites have no business here.
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin") return status(403)

  const body = await readCapped(request)
  if (body === null) return status(413)
  let json: unknown = null
  try {
    json = JSON.parse(body)
  } catch {
    return status(400)
  }
  const parsed = reportSchema.safeParse(json)
  if (!parsed.success) return status(400)

  if (await isRateLimited(proxiedClientIp(request.headers) ?? "unknown")) return status(429)

  const report = parsed.data
  const userAgent = request.headers.get("user-agent") ?? ""
  const key = {
    source: report.source,
    outcome: report.outcome,
    permission: report.permission,
    browser: browserFamily(userAgent),
    os: osFamily(userAgent),
  }

  if (!SUCCESS.has(report.outcome)) {
    console.warn(
      JSON.stringify({
        event: "geolocation-failed",
        ...key,
        durationMs: report.durationMs,
        message: printable(report.message),
      })
    )
  }

  try {
    await recordGeoReport(key)
  } catch {
    console.error(JSON.stringify({ event: "geolocation-report-not-saved" }))
  }
  return status(204)
}
