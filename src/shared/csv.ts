export type CsvCell = string | number | undefined | null

/** Encode one CSV cell with spreadsheet formula-injection protection on text values. */
export function encodeCsvCell(value: CsvCell): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  const unsafe = /^[\t\r\n]|^[\s\p{C}]*[=+@\-＝＋＠－]/u.test(value)
  const text = unsafe ? "'" + value : value
  return /[",;\t\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

export function formatCsv(
  headers: readonly string[],
  rows: readonly (readonly CsvCell[])[],
): string {
  const lines = [headers.join(','), ...rows.map((row) => row.map(encodeCsvCell).join(','))]
  return lines.join('\r\n') + '\r\n'
}
