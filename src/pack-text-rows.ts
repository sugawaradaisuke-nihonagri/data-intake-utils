type TextRows = readonly (readonly string[])[];

export type PackedTextRows = TextRows | {
  dictionary: string[];
  rows: (string | number)[][];
};

/** Replaces repeated cells with dictionary indices when that reduces UTF-8 JSON size. */
export function packTextRows(rows: TextRows): PackedTextRows {
  const counts = new Map<string, number>();
  for (const row of rows) {
    for (const value of row) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }

  const dictionary: string[] = [];
  const indices = new Map<string, number>();
  const encoder = new TextEncoder();
  // Both formats contain the same row brackets and commas. Only the envelope,
  // dictionary entries and substituted cells change the serialized size.
  const envelopeBytes = JSON.stringify({ dictionary: [], rows: [] }).length - 2;
  let savedBytes = 0;
  for (const [value, count] of counts) {
    if (count < 2) continue;
    const literalBytes = encoder.encode(JSON.stringify(value)).length;
    const indexBytes = String(dictionary.length).length;
    const entryBytes = literalBytes + (dictionary.length === 0 ? 0 : 1);
    const saving = count * (literalBytes - indexBytes) - entryBytes;
    if (saving <= 0) continue;
    indices.set(value, dictionary.length);
    dictionary.push(value);
    savedBytes += saving;
  }

  if (savedBytes <= envelopeBytes) return rows;
  return {
    dictionary,
    rows: rows.map(row => row.map(value => indices.get(value) ?? value)),
  };
}

/** Restores a table from either its plain JSON form or its dictionary form. */
export function unpackTextRows(packed: unknown): string[][] {
  let rows: unknown = packed;
  let dictionary: string[] = [];
  if (!Array.isArray(packed)) {
    if (typeof packed !== 'object' || packed === null ||
        !('dictionary' in packed) || !Array.isArray(packed.dictionary) ||
        !('rows' in packed)) {
      throw new TypeError('Expected a text table or a dictionary and rows');
    }
    dictionary = Array.from(packed.dictionary, (value: unknown) => {
      if (typeof value !== 'string') throw new TypeError('Expected a string dictionary entry');
      return value;
    });
    rows = packed.rows;
  }

  if (!Array.isArray(rows)) throw new TypeError('Expected rows to be an array');
  return Array.from(rows, (row: unknown) => {
    if (!Array.isArray(row)) throw new TypeError('Expected each row to be an array');
    return Array.from(row, (cell: unknown) => {
      if (typeof cell === 'string') return cell;
      if (typeof cell === 'number' && Number.isInteger(cell) &&
          cell >= 0 && cell < dictionary.length) {
        return dictionary[cell]!;
      }
      throw new TypeError('Expected a string or a valid dictionary index');
    });
  });
}
