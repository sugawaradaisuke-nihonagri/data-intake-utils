/**
 * Projects data rows onto named CSV headers in the requested order.
 * Names match exactly. Requesting a column twice repeats it in the output.
 * Missing or ambiguous headers and rows missing a selected cell throw.
 *
 * @example selectColumns(['id', 'color'], [['1', 'blue']], ['color']) // [['blue']]
 */
export function selectColumns(
  header: readonly string[],
  rows: readonly (readonly string[])[],
  requested: readonly string[],
): string[][] {
  const positions = new Map<string, number | null>();
  for (const [index, name] of header.entries()) {
    positions.set(name, positions.has(name) ? null : index);
  }

  const indices = requested.map(name => {
    const index = positions.get(name);
    if (index === undefined) throw new Error(`Missing header: ${JSON.stringify(name)}`);
    if (index === null) throw new Error(`Ambiguous header: ${JSON.stringify(name)}`);
    return index;
  });

  return rows.map((row, rowIndex) => indices.map(index => {
    if (index >= row.length) {
      throw new Error(`Data row ${rowIndex + 1} is missing column ${JSON.stringify(header[index])}`);
    }
    return row[index]!;
  }));
}
