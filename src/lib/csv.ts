type Cell = string | number | null | undefined;

/**
 * RFC 4180 CSV. Text cells a spreadsheet would run as a formula (starting
 * with = + - @) get a leading apostrophe, since names and remarks are user
 * input.
 */
export function toCsv(rows: Cell[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function csvCell(value: Cell): string {
  let text = value == null ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
