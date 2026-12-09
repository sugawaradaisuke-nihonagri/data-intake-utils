import { assertCsvImportSchema, type CsvImportColumn, type CsvImportSchema } from './validate-csv-import.ts';

// A tuple slot guarantees its name only when it contains one string literal.
type FixedName<Name extends string, AllNames = Name> = Name extends string
  ? [AllNames] extends [Name] ? {} extends Record<Name, never> ? never : Name : never
  : never;

type RequiredFlags<Column extends CsvImportColumn> = Column extends CsvImportColumn
  ? 'required' extends keyof Column ? Column['required'] : never
  : never;

type RequiredTextName<Column extends CsvImportColumn> = [Column['kind']] extends ['text']
  ? false extends RequiredFlags<Column> ? never : FixedName<Column['name']>
  : never;

type RequiredTextNames<Columns extends readonly CsvImportColumn[]> = {
  [Index in keyof Columns]: Columns[Index] extends CsvImportColumn ? RequiredTextName<Columns[Index]> : never;
}[number];

// Each possible fixed layout must supply the ID. Dynamically assembled column
// arrays are checked at runtime because the compiler cannot enumerate them.
type MissingIdInLayout<Columns extends readonly CsvImportColumn[], Name extends string> =
  Columns extends readonly CsvImportColumn[]
    ? number extends Columns['length'] ? never
      : [Name] extends [RequiredTextNames<Columns>] ? never : Columns
    : never;

type InvalidIds<Schema extends CsvImportSchema> = Schema extends CsvImportSchema
  ? 'uniqueBy' extends keyof Schema
    ? MissingIdInLayout<Schema['columns'], Extract<Schema['uniqueBy'], string>>
    : never
  : never;

/**
 * Validates a reusable import schema and preserves its literal column types.
 * With literal column tuples, uniqueBy must name a required text column in
 * every possible layout. For runtime-configured arrays, validation throws if
 * the selected column is missing or ineligible. Returns the supplied object.
 */
export function defineCsvImportSchema<const Schema extends CsvImportSchema>(
  schema: Schema & ([InvalidIds<Schema>] extends [never] ? unknown : { readonly uniqueBy?: never }),
): Schema {
  assertCsvImportSchema(schema);
  return schema;
}
