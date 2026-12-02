import { describe, it, expect, vi, beforeEach } from "vitest"

const { mockPrisma, mockRequireRole, mockRevalidatePath } = vi.hoisted(() => ({
  mockPrisma: {
    registrationLink: { upsert: vi.fn((args: unknown) => args) },
    $transaction: vi.fn(),
  },
  mockRequireRole: vi.fn(),
  mockRevalidatePath: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/rbac", () => ({ requireRole: mockRequireRole }))
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }))

import { updateRegistrationLinks } from "./registration-links"

const form = (data: Record<string, string>) => {
  const formData = new FormData()
  Object.entries(data).forEach(([key, value]) => formData.append(key, value))
  return formData
}

const ORNE = "https://cdt61.tourinsoft.com/questionnaire-web/a/b/add.aspx"

describe("updateRegistrationLinks", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireRole.mockResolvedValue({ id: "u1", role: "EDITOR", departments: [] })
    mockPrisma.$transaction.mockResolvedValue([])
  })

  it("refuses anyone who is not an editor before touching the database", async () => {
    mockRequireRole.mockRejectedValue(new Error("Unauthorized: not authenticated"))
    const result = await updateRegistrationLinks(form({ ORNE }))
    expect(result.success).toBe(false)
    expect(mockRequireRole).toHaveBeenCalledWith("EDITOR")
    expect(mockPrisma.registrationLink.upsert).not.toHaveBeenCalled()
    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })

  it("upserts every posted department, creating missing rows in code order", async () => {
    const result = await updateRegistrationLinks(
      form({ CALVADOS: "", ORNE: `  ${ORNE}  `, SEINE_MARITIME: "https://cdt76.example/add" })
    )
    expect(result.success).toBe(true)
    expect(mockPrisma.registrationLink.upsert.mock.calls.map(([args]) => args)).toEqual([
      {
        where: { department: "CALVADOS" },
        update: { url: "" },
        create: { department: "CALVADOS", url: "", order: 0 },
      },
      {
        where: { department: "ORNE" },
        update: { url: ORNE },
        create: { department: "ORNE", url: ORNE, order: 3 },
      },
      {
        where: { department: "SEINE_MARITIME" },
        update: { url: "https://cdt76.example/add" },
        create: { department: "SEINE_MARITIME", url: "https://cdt76.example/add", order: 4 },
      },
    ])
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1)
    expect(mockRevalidatePath).toHaveBeenCalledWith("/fr/inscription")
  })

  it("rejects an invalid URL and saves nothing", async () => {
    const result = await updateRegistrationLinks(form({ ORNE, EURE: "pas une url" }))
    expect(result).toEqual({ success: false, message: "URL invalide pour Eure." })
    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })

  it("refuses a local editor's crafted link for another department", async () => {
    mockRequireRole.mockResolvedValue({ id: "u2", role: "EDITOR", departments: ["ORNE"] })
    const result = await updateRegistrationLinks(form({ ORNE, EURE: "https://evil.example/" }))
    expect(result.success).toBe(false)
    expect(result.message).toContain("refusée")
    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })
})
