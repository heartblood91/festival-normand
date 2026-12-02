import type { Department, Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { AuthenticatedUser } from "@/lib/rbac"

type ScopedUser = Pick<AuthenticatedUser, "role" | "departments">

export const OUT_OF_SCOPE = "Unauthorized: outside your departments"

/**
 * The departments a user may see and edit, or null for every department.
 * Admins and editors without departments are national; the others are local editors.
 */
export const departmentScope = (user: ScopedUser): Department[] | null =>
  user.role === "ADMIN" || user.departments.length === 0 ? null : user.departments

export const isNationalUser = (user: ScopedUser): boolean => departmentScope(user) === null

export const canEditDepartment = (user: ScopedUser, department: Department): boolean => {
  const scope = departmentScope(user)
  return scope === null || scope.includes(department)
}

export const requireDepartmentInScope = (user: ScopedUser, department: Department): void => {
  if (!canEditDepartment(user, department)) throw new Error(OUT_OF_SCOPE)
}

/** Event filter of a user's departments, to AND with any other filter. */
export const eventScopeWhere = (user: ScopedUser): Prisma.EventWhereInput => {
  const scope = departmentScope(user)
  return scope === null ? {} : { department: { in: scope } }
}

/**
 * The department filter of a list: a local editor asking for another department gets
 * an empty list rather than an error, and no filter means all of their departments.
 */
export const scopedDepartmentFilter = (
  user: ScopedUser,
  requested: Department | null | undefined
): Prisma.EventWhereInput => {
  const scope = departmentScope(user)
  if (scope === null) return requested ? { department: requested } : {}
  if (requested) return { department: { in: scope.includes(requested) ? [requested] : [] } }
  return { department: { in: scope } }
}

/**
 * Throws when one of the events belongs to a department outside the user's scope.
 * Server actions call it before any write: the ids come from the client.
 * Unknown ids are left to the caller, which already ignores them.
 */
export const requireEventsInScope = async (user: ScopedUser, eventIds: string[]): Promise<void> => {
  const scope = departmentScope(user)
  if (scope === null || eventIds.length === 0) return
  const outside = await prisma.event.count({
    where: { id: { in: eventIds }, department: { notIn: scope } },
  })
  if (outside > 0) throw new Error(OUT_OF_SCOPE)
}

/** Restricts a list of event-linked rows (issues, changes, reviews…) to the user's scope. */
export const relatedEventScopeWhere = (user: ScopedUser): { event?: Prisma.EventWhereInput } => {
  const scope = departmentScope(user)
  return scope === null ? {} : { event: { department: { in: scope } } }
}

/**
 * Throws when one of the rows a client sent is linked to an event outside the user's
 * scope. `countOutside` counts the requested rows whose event matches the given filter.
 */
export const requireRowsInScope = async (
  user: ScopedUser,
  countOutside: (outside: Prisma.EventWhereInput) => Promise<number>
): Promise<void> => {
  const scope = departmentScope(user)
  if (scope === null) return
  if ((await countOutside({ department: { notIn: scope } })) > 0) throw new Error(OUT_OF_SCOPE)
}

export const isOutOfScope = (error: unknown): boolean =>
  error instanceof Error && error.message === OUT_OF_SCOPE

export const OUT_OF_SCOPE_MESSAGE =
  "Action refusée : elle concerne un département qui ne vous est pas attribué."

/** Adds the user's scope to an event filter; national users get the filter unchanged. */
export const withEventScope = (
  user: ScopedUser,
  where: Prisma.EventWhereInput
): Prisma.EventWhereInput => {
  const scope = departmentScope(user)
  return scope === null ? where : { AND: [where, { department: { in: scope } }] }
}

/** Actions over every department (batch runs, bulk searches) are for national users. */
export const requireNational = (user: ScopedUser): void => {
  if (!isNationalUser(user)) throw new Error(OUT_OF_SCOPE)
}

/** The message of a failed action, with the scope refusal in plain French. */
export const actionErrorMessage = (error: unknown): string =>
  isOutOfScope(error)
    ? OUT_OF_SCOPE_MESSAGE
    : error instanceof Error
      ? error.message
      : "Une erreur est survenue."
