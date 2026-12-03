// Shared by the "À traiter" page and its client chips: a constant exported from a
// "use client" module reaches server code as a client reference, not as its value.

/** Remembers the department chosen on "À traiter" for the next visit. */
export const TODO_DEPARTMENT_COOKIE = "pel-admin-departement"
