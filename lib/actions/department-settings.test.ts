import { describe, it, expect, vi, beforeEach } from "vitest"

const { mockPrisma, mockRequireRole, mockUpdateTag, mockRevalidatePath } = vi.hoisted(() => ({
  mockPrisma: {
    departmentSetting: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
  mockRequireRole: vi.fn(),
  mockUpdateTag: vi.fn(),
  mockRevalidatePath: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }))
vi.mock("@/lib/rbac", () => ({ requireRole: mockRequireRole }))
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath, updateTag: mockUpdateTag }))

import { updateDepartmentEmbargo } from "./department-settings"

const form = (data: Record<string, string>) => {
  const formData = new FormData()
  Object.entries(data).forEach(([key, value]) => formData.append(key, value))
  return formData
}

describe("updateDepartmentEmbargo", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireRole.mockResolvedValue({ id: "u1", role: "EDITOR", departments: [] })
    mockPrisma.departmentSetting.upsert.mockImplementation((args) => args)
    mockPrisma.$transaction.mockResolvedValue([])
  })

  it("requires the EDITOR role before touching the database", async () => {
    mockRequireRole.mockRejectedValue(new Error("Accès refusé"))
    const result = await updateDepartmentEmbargo(form({ CALVADOS: "2027-03-15" }))
    expect(result.success).toBe(false)
    expect(mockRequireRole).toHaveBeenCalledWith("EDITOR")
    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })

  it("stores one date per posted department, empty meaning no embargo", async () => {
    const result = await updateDepartmentEmbargo(form({ CALVADOS: "2027-03-15", ORNE: "" }))
    expect(result.success).toBe(true)
    const upserts = mockPrisma.departmentSetting.upsert.mock.calls.map(([args]) => args)
    // Departments the form does not post keep their date.
    expect(upserts).toHaveLength(2)
    const calvados = upserts.find((args) => args.where.department === "CALVADOS")
    expect(calvados.update.publishFrom).toEqual(new Date("2027-03-15T00:00:00"))
    const orne = upserts.find((args) => args.where.department === "ORNE")
    expect(orne.update.publishFrom).toBeNull()
    expect(mockUpdateTag).toHaveBeenCalledWith("events")
  })

  it("refreshes event pages cached while they answered 404", async () => {
    await updateDepartmentEmbargo(form({ CALVADOS: "" }))
    expect(mockRevalidatePath).toHaveBeenCalledWith("/[locale]/(public)/evenement/[slug]", "page")
  })

  it("rejects a malformed date", async () => {
    const result = await updateDepartmentEmbargo(form({ CALVADOS: "15/03/2027" }))
    expect(result.success).toBe(false)
    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })

  it("refuses a local editor's crafted date for another department", async () => {
    mockRequireRole.mockResolvedValue({ id: "u2", role: "EDITOR", departments: ["ORNE"] })
    const result = await updateDepartmentEmbargo(form({ ORNE: "", EURE: "2027-03-15" }))
    expect(result.success).toBe(false)
    expect(result.message).toContain("refusée")
    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })

  it("lets a local editor set their own department", async () => {
    mockRequireRole.mockResolvedValue({ id: "u2", role: "EDITOR", departments: ["ORNE"] })
    const result = await updateDepartmentEmbargo(form({ ORNE: "2027-03-15" }))
    expect(result.success).toBe(true)
    expect(mockPrisma.departmentSetting.upsert).toHaveBeenCalledTimes(1)
  })
})
