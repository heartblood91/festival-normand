import { DEPARTMENTS, type DepartmentMeta } from "@/lib/festival/departments"

export type DepartmentRegistration = {
  department: DepartmentMeta["enum"]
  code: DepartmentMeta["code"]
  /** Department form, or null while it is not online yet */
  url: string | null
}

const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value)
    return protocol === "https:" || protocol === "http:"
  } catch {
    return false
  }
}

/** The five departments in code order (14, 27, 50, 61, 76). */
export const DEPARTMENTS_BY_CODE = [...DEPARTMENTS].sort((a, b) => a.code.localeCompare(b.code))

export type AdminRegistrationLink = {
  department: DepartmentMeta["enum"]
  /** Stored URL as typed in the admin; empty when the department has no row yet. */
  url: string
}

/**
 * Every department for the admin form, including those not saved yet. A local
 * editor's scope (`null` = national) keeps only their departments.
 */
export const adminRegistrationLinks = (
  links: { department: string; url: string }[],
  scope: readonly string[] | null = null
): AdminRegistrationLink[] =>
  DEPARTMENTS_BY_CODE.filter((dept) => scope === null || scope.includes(dept.enum)).map((dept) => ({
    department: dept.enum,
    url: links.find((link) => link.department === dept.enum)?.url ?? "",
  }))

/**
 * One entry per Norman department, in department-code order, so visitors
 * always find theirs. URLs come from the admin; anything that is not a plain
 * http(s) link is dropped rather than rendered as a clickable href.
 */
export const departmentRegistrations = (
  links: { department: string; url: string }[]
): DepartmentRegistration[] =>
  DEPARTMENTS_BY_CODE.map((dept) => {
    const url = links.find((link) => link.department === dept.enum)?.url.trim() ?? ""
    return { department: dept.enum, code: dept.code, url: isHttpUrl(url) ? url : null }
  })
