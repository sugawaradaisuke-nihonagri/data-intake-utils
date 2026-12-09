import { parseDecimalUnits } from './decimal-units.ts';
import { parseCalendarDate } from './parse-calendar-date.ts';
import { CsvSyntaxError, parseCsvLines } from './parse-records.ts';
import { indexCsvHeaders } from './select-columns.ts';

type ColumnOptions = { readonly name: string; readonly required?: boolean };

export type CsvImportColumn = ColumnOptions & (
  | { readonly kind: 'text' | 'date' }
  | { readonly kind: 'decimal'; readonly scale: number }
);

export type CsvImportSchema = {
  readonly columns: readonly CsvImportColumn[];
  /** Optional name of a required text column used to reject duplicate IDs. */
  readonly uniqueBy?: string;
};

export type CsvImportIssue =
  | { code: 'empty_input' | 'csv_syntax'; row: number }
  | { code: 'row_width'; row: number; expected: number; actual: number }
  | {
    code: 'missing_header' | 'ambiguous_header' | 'missing_value'
      | 'invalid_date' | 'invalid_decimal' | 'duplicate_id';
    row: number;
    column: string;
  };

type CsvImportValue = string | bigint | null;
type CsvImportDictionary = Partial<Record<string, CsvImportValue>>;

type ValueOfKind<Kind extends CsvImportColumn['kind']> = Kind extends 'decimal' ? bigint : string;

type ValueOfColumn<Column extends CsvImportColumn> = ValueOfKind<Column['kind']>
  | ('required' extends keyof Column ? false extends Column['required'] ? null : never : never);

type ValuesByName<Columns extends CsvImportColumn> = {
  [Column in Columns as Column['name']]: ValueOfColumn<Column>;
};

// A slot guarantees a key only if its name is exactly one string literal.
type FixedName<Name extends string, AllNames = Name> = Name extends string
  ? [AllNames] extends [Name] ? {} extends Record<Name, never> ? never : Name : never
  : never;

type RequiredKeys<Columns extends readonly CsvImportColumn[]> = {
  [Index in keyof Columns]: Columns[Index] extends CsvImportColumn ? FixedName<Columns[Index]['name']> : never;
}[number];

type TupleValues<Columns extends readonly CsvImportColumn[], Values = ValuesByName<Columns[number]>> =
  Partial<Values> & Pick<Values, Extract<RequiredKeys<Columns>, keyof Values>>;

type ValuesForColumns<Columns extends readonly CsvImportColumn[]> = Columns extends readonly CsvImportColumn[]
  ? number extends Columns['length'] ? CsvImportDictionary
    : string extends Columns[number]['name'] ? CsvImportDictionary
    : TupleValues<Columns>
  : never;

/** Fields are inferred from literal schemas. Dynamic schemas retain a partial dictionary. */
export type CsvImportValues<Schema extends CsvImportSchema> = ValuesForColumns<Schema['columns']>;

export type CsvImportRow<Values = CsvImportDictionary> = {
  row: number;
  values: Values;
};

export type CsvImportResult<Values = CsvImportDictionary> = {
  validRows: CsvImportRow<Values>[];
  issues: CsvImportIssue[];
};

/** Throws when the schema is inconsistent, independently of any CSV data. */
export function assertCsvImportSchema(schema: CsvImportSchema): void {
  if (schema.columns.length === 0) throw new TypeError('Select at least one CSV column');
  const names = new Set<string>();
  for (const column of schema.columns) {
    if (typeof column.name !== 'string' || !column.name.trim() || names.has(column.name)) {
      throw new TypeError('CSV column names must be non-empty and unique');
    }
    names.add(column.name);
    if (column.required !== undefined && typeof column.required !== 'boolean') {
      throw new TypeError('CSV column required must be a boolean');
    }
    switch (column.kind) {
      case 'decimal':
        parseDecimalUnits('0', column.scale);
        break;
      case 'text':
      case 'date':
        break;
      default:
        throw new TypeError('Unknown CSV column kind');
    }
  }

  if (schema.uniqueBy !== undefined) {
    const column = schema.columns.find(column => column.name === schema.uniqueBy);
    if (column?.kind !== 'text' || column.required === false) {
      throw new TypeError('uniqueBy must name a required text column');
    }
  }
}

function findDuplicateIds(rows: readonly string[][], index: number | undefined): Set<number> {
  const firstSeen = new Map<string, number>();
  const duplicates = new Set<number>();
  if (index === undefined) return duplicates;
  for (const [offset, cells] of rows.entries()) {
    const id = cells[index]?.trim();
    if (!id) continue;
    const first = firstSeen.get(id);
    if (first === undefined) {
      firstSeen.set(id, offset);
    } else {
      duplicates.add(first);
      duplicates.add(offset);
    }
  }
  return duplicates;
}

/**
 * Validates an in-memory CSV without performing writes. Row numbers are one-based
 * CSV records including the header, even when a quoted field spans multiple lines.
 * Issues include schema column names and positions without including input values.
 */
export function validateCsvImport<const Schema extends CsvImportSchema>(
  csv: string,
  schema: Schema,
): CsvImportResult<CsvImportValues<Schema>>;
export function validateCsvImport(csv: string, schema: CsvImportSchema): CsvImportResult {
  assertCsvImportSchema(schema);
  let records: string[][];
  try {
    records = parseCsvLines(csv, { strict: true });
  } catch (error) {
    if (!(error instanceof CsvSyntaxError)) throw error;
    return { validRows: [], issues: [{ code: 'csv_syntax', row: error.row }] };
  }

  const [header, ...rows] = records;
  if (!header) return { validRows: [], issues: [{ code: 'empty_input', row: 1 }] };

  const issues: CsvImportIssue[] = [];
  const validRows: CsvImportRow[] = [];
  const positions = indexCsvHeaders(header);
  const selected = schema.columns.map(column => {
    const index = positions.get(column.name);
    if (index === null) {
      issues.push({ code: 'ambiguous_header', row: 1, column: column.name });
    } else if (index === undefined && column.required !== false) {
      issues.push({ code: 'missing_header', row: 1, column: column.name });
    }
    return { column, index };
  });
  if (issues.length > 0) return { validRows, issues };

  const idColumn = schema.uniqueBy;
  const duplicates = findDuplicateIds(rows, idColumn === undefined ? undefined : positions.get(idColumn) ?? undefined);
  for (const [offset, cells] of rows.entries()) {
    const row = offset + 2;
    const issueCount = issues.length;
    if (cells.length !== header.length) {
      issues.push({ code: 'row_width', row, expected: header.length, actual: cells.length });
    }

    const entries: [string, string | bigint | null][] = [];
    for (const { column, index } of selected) {
      const raw = index == null ? undefined : cells[index];
      // A truncated row already has a width issue for physically absent cells.
      if (raw === undefined && index != null) continue;
      const value = raw?.trim() ?? '';
      if (value === '') {
        if (column.required !== false) issues.push({ code: 'missing_value', row, column: column.name });
        entries.push([column.name, null]);
        continue;
      }

      switch (column.kind) {
        case 'text':
          entries.push([column.name, value]);
          break;
        case 'date': {
          const normalized = parseCalendarDate(value);
          if (normalized === null) issues.push({ code: 'invalid_date', row, column: column.name });
          entries.push([column.name, normalized]);
          break;
        }
        case 'decimal': {
          const units = parseDecimalUnits(value, column.scale);
          if (units === null) issues.push({ code: 'invalid_decimal', row, column: column.name });
          entries.push([column.name, units]);
          break;
        }
      }
    }
    if (idColumn !== undefined && duplicates.has(offset)) {
      issues.push({ code: 'duplicate_id', row, column: idColumn });
    }
    if (issues.length === issueCount) {
      validRows.push({ row, values: Object.fromEntries(entries) });
    }
  }
  return { validRows, issues };
}
