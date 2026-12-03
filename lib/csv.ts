const csvCell = (value: string) => {
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Semicolon-separated with a BOM, so Excel in French opens accents and columns correctly. */
export const toCsv = (rows: string[][]) =>
  `﻿${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}\r\n`

/** A decimal number as French spreadsheets read it. */
export const csvNumber = (value: number, digits = 6) =>
  Number(value.toFixed(digits)).toString().replace(".", ",")
