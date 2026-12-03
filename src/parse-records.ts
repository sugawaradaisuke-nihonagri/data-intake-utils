/** Reads comma-separated records, ignoring an optional BOM at the start of the file. */
export function parseCsvLines(text: string): string[][] {
  const lines: string[][] = [];
  let currentLine: string[] = [];
  let currentField = '';
  let inQuotes = false;

  let recordStart = text.startsWith('\uFEFF') ? 1 : 0;
  for (let i = recordStart; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++; // skip next quote
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentLine.push(currentField);
        currentField = '';
      } else if (char === '\r' || char === '\n') {
        currentLine.push(currentField);
        currentField = '';
        lines.push(currentLine);
        currentLine = [];
        if (char === '\r' && nextChar === '\n') i++;
        recordStart = i + 1;
      } else {
        currentField += char;
      }
    }
  }

  if (recordStart < text.length) {
    currentLine.push(currentField);
    lines.push(currentLine);
  }

  return lines;
}
