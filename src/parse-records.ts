export class CsvSyntaxError extends SyntaxError {
  readonly row: number;

  constructor(row: number) {
    super(`Invalid CSV quoting in record ${row}`);
    this.name = 'CsvSyntaxError';
    this.row = row;
  }
}

/**
 * Reads comma-separated records, ignoring an optional initial BOM.
 * With strict quoting, malformed quotes throw with the one-based record number.
 * Set stripInitialBom to false when the input is a fragment of a larger file.
 */
export function parseCsvLines(
  text: string,
  { strict = false, stripInitialBom = true }: { strict?: boolean; stripInitialBom?: boolean } = {},
): string[][] {
  const lines: string[][] = [];
  let currentLine: string[] = [];
  let currentField = '';
  let inQuotes = false;
  let closedQuote = false;

  let recordStart = stripInitialBom && text.startsWith('\uFEFF') ? 1 : 0;
  for (let i = recordStart; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++; // skip next quote
      } else if (char === '"') {
        inQuotes = false;
        closedQuote = true;
      } else {
        currentField += char;
      }
    } else {
      const endsField = char === ',' || char === '\r' || char === '\n';
      if (strict && closedQuote && !endsField) throw new CsvSyntaxError(lines.length + 1);
      if (char === '"') {
        if (strict && currentField.length > 0) throw new CsvSyntaxError(lines.length + 1);
        inQuotes = true;
      } else if (char === ',') {
        currentLine.push(currentField);
        currentField = '';
        closedQuote = false;
      } else if (char === '\r' || char === '\n') {
        currentLine.push(currentField);
        currentField = '';
        closedQuote = false;
        lines.push(currentLine);
        currentLine = [];
        if (char === '\r' && nextChar === '\n') i++;
        recordStart = i + 1;
      } else {
        currentField += char;
      }
    }
  }

  if (strict && inQuotes) throw new CsvSyntaxError(lines.length + 1);
  if (recordStart < text.length) {
    currentLine.push(currentField);
    lines.push(currentLine);
  }

  return lines;
}
