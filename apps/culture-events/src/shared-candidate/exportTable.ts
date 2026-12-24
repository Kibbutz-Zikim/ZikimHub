/**
 * SDK candidate: turns rows of text into a file the person downloads, or into text to paste.
 * Nothing here knows about events. The caller passes text that is already translated and formatted;
 * the first row is the heading.
 */

/**
 * Keeps a spreadsheet from changing what was written: "012" would become 12, and text that starts
 * with = + - @ would run as a formula. Names and ticket types are typed by people.
 */
function asWritten(text: string): string {
  if (/^0\d+$/.test(text)) return `="${text}"`;
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

function cell(text: string, separator: string): string {
  const safe = asWritten(text);
  return safe.includes(separator) || /["\r\n]/.test(safe)
    ? `"${safe.replaceAll('"', '""')}"`
    : safe;
}

export const toText = (rows: string[][], separator: string) =>
  rows.map((row) => row.map((text) => cell(text, separator)).join(separator)).join('\r\n');

/** A .csv file. The mark at the start makes Excel read Hebrew correctly. */
export function downloadCsv(fileName: string, rows: string[][]) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', toText(rows, ',')], { type: 'text/csv;charset=utf-8' }),
  );
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `${fileName}.csv`,
  });
  link.click();
  // Not at once: some phones start the download a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Tab-separated, so pasting into a spreadsheet or a message keeps the columns. Rejects if refused. */
export const copyRows = (rows: string[][]) => navigator.clipboard.writeText(toText(rows, '\t'));
