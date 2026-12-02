import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockUser, mockFindMany } = vi.hoisted(() => ({
  mockUser: vi.fn(),
  mockFindMany: vi.fn(),
}))

vi.mock("@/lib/rbac", () => ({ getAuthenticatedUser: mockUser }))
vi.mock("@/lib/prisma", () => ({ prisma: { aiUsage: { findMany: mockFindMany } } }))

import { GET } from "./route"

describe("GET /api/admin/ai-usage/export", () => {
  beforeEach(() => {
    mockUser.mockReset()
    mockFindMany.mockReset().mockResolvedValue([])
  })

  it("refuses anonymous callers before reading the register", async () => {
    mockUser.mockResolvedValue(null)
    const response = await GET()
    expect(response.status).toBe(401)
    expect(mockFindMany).not.toHaveBeenCalled()
  })

  it("refuses editors: the register names providers and users", async () => {
    mockUser.mockResolvedValue({ id: "u", role: "EDITOR", departments: [] })
    const response = await GET()
    expect(response.status).toBe(403)
    expect(mockFindMany).not.toHaveBeenCalled()
  })

  it("sends the register as an uncached CSV attachment to admins", async () => {
    mockUser.mockResolvedValue({ id: "u", role: "ADMIN", departments: [] })
    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8")
    expect(response.headers.get("Cache-Control")).toBe("no-store")
    expect(response.headers.get("Content-Disposition")).toMatch(
      /^attachment; filename="consommation-ia-\d{4}-\d{2}-\d{2}\.csv"$/
    )
    expect(await response.text()).toContain("Fonction;Code fonction")
  })
})
