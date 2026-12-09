import type { CsvImportRow } from './validate-csv-import.ts';

type Cells = Partial<Record<string, string | bigint | null>>;
type JsonCell<Value> = Value extends bigint ? `${Value}` : Value extends undefined ? null : Value;

export type CsvImportWireValues<Values extends Cells> = {
  [Key in keyof Values as Key extends string | number ? Key : never]: JsonCell<Values[Key]>;
};

/**
 * Encodes validated CSV rows for JSON transport. Decimal units are written as
 * base-10 strings, retaining the full integer precision. Null stays null.
 * Present undefined fields map to null and absent fields remain absent.
 * Row numbers and configured column keys remain available.
 */
export function encodeCsvImportRows<Values extends Cells>(
  rows: readonly CsvImportRow<Values>[],
): CsvImportRow<CsvImportWireValues<Values>>[] {
  return rows.map(({ row, values }) => {
    const entries = Object.entries(values).map(([key, value]) => {
      if (value == null) return [key, null] as const;
      if (typeof value === 'string') return [key, value] as const;
      if (typeof value === 'bigint') return [key, value.toString()] as const;
      throw new TypeError(`Row ${row} contains an unsupported import value`);
    });
    // Object.entries selects own string keys. Each of those values is
    // preserved or converted by the same cases represented in JsonCell.
    return { row, values: Object.fromEntries(entries) as CsvImportWireValues<Values> };
  });
}
