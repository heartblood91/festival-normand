/**
 * Prisma reads a relation in a second query: a row whose event was deleted in between comes back
 * with a null event, whatever its type says, and crashed the page that showed it.
 */
export const withEvent = <Row extends { event: object }>(rows: Row[]): Row[] =>
  rows.filter((row) => (row.event as object | null) !== null)
