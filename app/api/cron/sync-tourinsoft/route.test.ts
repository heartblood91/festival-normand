import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { runTourinsoftSync } = vi.hoisted(() => ({ runTourinsoftSync: vi.fn() }))
vi.mock("@/lib/tourinsoft/sync", () => ({ runTourinsoftSync }))
vi.mock("@/lib/images/auto-alt", () => ({ fillAltsAfterSync: vi.fn() }))
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}))

import { GET } from "./route"

const request = (authorization?: string) =>
  new NextRequest("http://localhost/api/cron/sync-tourinsoft", {
    headers: authorization ? { authorization } : {},
  })

describe("GET /api/cron/sync-tourinsoft", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("CRON_SECRET", "cron-secret")
    runTourinsoftSync.mockResolvedValue({ status: "SUCCESS" })
  })

  it.each([undefined, "cron-secret", "Bearer wrong", "Bearer cron-secre", "Basic cron-secret"])(
    "refuses the authorization %s",
    async (authorization) => {
      expect((await GET(request(authorization))).status).toBe(401)
      expect(runTourinsoftSync).not.toHaveBeenCalled()
    }
  )

  it("refuses everyone while CRON_SECRET is unset", async () => {
    vi.stubEnv("CRON_SECRET", "")
    expect((await GET(request("Bearer "))).status).toBe(401)
  })

  it("runs the sync with the right bearer", async () => {
    expect((await GET(request("Bearer cron-secret"))).status).toBe(200)
    expect(runTourinsoftSync).toHaveBeenCalledWith({ trigger: "cron", limit: Infinity })
  })
})
