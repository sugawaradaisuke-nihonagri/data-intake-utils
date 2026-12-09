/** Maps header names to their index, or to null when the name is ambiguous. */
export function indexCsvHeaders(header: readonly string[]): Map<string, number | null> {
  const positions = new Map<string, number | null>();
  for (const [index, name] of header.entries()) {
    positions.set(name, positions.has(name) ? null : index);
  }
  return positions;
}

// A union can choose among names. A template pattern describes an index rather
// than a required property, so an empty record can satisfy it.
type IsSingleName<Name extends string, All = Name> = Name extends string
  ? [All] extends [Name]
    ? {} extends Record<Name, never> ? false : true
    : false
  : false;

type IsNameTuple<Names extends readonly string[]> =
  Names extends readonly [] ? true
    : Names extends readonly [infer First extends string, ...infer Rest extends readonly string[]]
      ? IsSingleName<First> extends true ? IsNameTuple<Rest> : false
      : false;

type ColumnIndex<
  Header extends readonly string[],
  Name extends string,
  Prefix extends unknown[] = [],
> = Header extends readonly [infer First extends string, ...infer Rest extends readonly string[]]
  ? First extends Name
    ? Name extends Rest[number] ? undefined : Prefix['length']
    : ColumnIndex<Rest, Name, [...Prefix, unknown]>
  : undefined;

type SelectedCell<Row extends readonly string[], Index> =
  Index extends number ? Row[Index] extends string ? Row[Index] : string : string;

type ProjectedRow<
  Header extends readonly string[],
  Row extends readonly string[],
  Requested extends readonly string[],
> = {
  -readonly [Index in keyof Requested]: SelectedCell<Row, ColumnIndex<Header, Requested[Index] & string>>;
};

export type SelectedColumns<
  Header extends readonly string[],
  Rows extends readonly (readonly string[])[],
  Requested extends readonly string[],
> = IsNameTuple<Header> extends true
  ? IsNameTuple<Requested> extends true
    ? { -readonly [Index in keyof Rows]: ProjectedRow<Header, Rows[Index], Requested> }
    : string[][]
  : string[][];

/**
 * Projects data rows onto named CSV headers in the requested order.
 * Names match exactly. Requesting a column twice repeats it in the output.
 * Missing or ambiguous headers and rows missing a selected cell throw.
 * Literal header and request tuples preserve the order and known cell types.
 *
 * @example selectColumns(['id', 'color'], [['1', 'blue']], ['color']) // [['blue']]
 */
export function selectColumns<
  const Header extends readonly string[],
  const Rows extends readonly (readonly string[])[],
  const Requested extends readonly string[],
>(header: Header, rows: Rows, requested: Requested): SelectedColumns<Header, Rows, Requested>;
export function selectColumns(
  header: readonly string[],
  rows: readonly (readonly string[])[],
  requested: readonly string[],
): string[][] {
  const positions = indexCsvHeaders(header);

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
