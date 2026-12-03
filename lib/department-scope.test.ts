import { describe, expect, it, vi } from "vitest"

const { mockCount } = vi.hoisted(() => ({ mockCount: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { event: { count: mockCount } } }))

import {
  canEditDepartment,
  departmentScope,
  OUT_OF_SCOPE,
  requireEventsInScope,
  requireRowsInScope,
  scopedDepartmentFilter,
  withEventScope,
} from "./department-scope"

const national = { role: "EDITOR" as const, departments: [] }
const local = { role: "EDITOR" as const, departments: ["CALVADOS" as const, "ORNE" as const] }
const admin = { role: "ADMIN" as const, departments: ["EURE" as const] }

describe("department scope", () => {
  it("treats admins and editors without departments as national", () => {
    expect(departmentScope(national)).toBeNull()
    expect(departmentScope(admin)).toBeNull()
    expect(departmentScope(local)).toEqual(["CALVADOS", "ORNE"])
  })

  it("lets a local editor edit only their departments", () => {
    expect(canEditDepartment(local, "ORNE")).toBe(true)
    expect(canEditDepartment(local, "EURE")).toBe(false)
    expect(canEditDepartment(national, "EURE")).toBe(true)
  })

  it("narrows list filters to the user's departments", () => {
    expect(scopedDepartmentFilter(national, "EURE")).toEqual({ department: "EURE" })
    expect(scopedDepartmentFilter(local, undefined)).toEqual({
      department: { in: ["CALVADOS", "ORNE"] },
    })
    expect(scopedDepartmentFilter(local, "ORNE")).toEqual({ department: { in: ["ORNE"] } })
    expect(scopedDepartmentFilter(local, "EURE")).toEqual({ department: { in: [] } })
    expect(withEventScope(national, { published: true })).toEqual({ published: true })
    expect(withEventScope(local, { published: true })).toEqual({
      AND: [{ published: true }, { department: { in: ["CALVADOS", "ORNE"] } }],
    })
  })

  it("refuses ids of events outside the scope", async () => {
    mockCount.mockResolvedValueOnce(1)
    await expect(requireEventsInScope(local, ["e1"])).rejects.toThrow(OUT_OF_SCOPE)
    expect(mockCount).toHaveBeenCalledWith({
      where: { id: { in: ["e1"] }, department: { notIn: ["CALVADOS", "ORNE"] } },
    })

    mockCount.mockResolvedValueOnce(0)
    await expect(requireEventsInScope(local, ["e2"])).resolves.toBeUndefined()

    mockCount.mockClear()
    await expect(requireEventsInScope(national, ["e1"])).resolves.toBeUndefined()
    expect(mockCount).not.toHaveBeenCalled()
  })

  it("checks linked rows through their event", async () => {
    const countOutside = vi.fn().mockResolvedValue(2)
    await expect(requireRowsInScope(local, countOutside)).rejects.toThrow(OUT_OF_SCOPE)
    expect(countOutside).toHaveBeenCalledWith({ department: { notIn: ["CALVADOS", "ORNE"] } })
    await expect(requireRowsInScope(national, countOutside)).resolves.toBeUndefined()
  })
})
