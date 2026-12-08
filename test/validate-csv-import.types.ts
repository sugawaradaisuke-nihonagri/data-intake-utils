import { validateCsvImport, type CsvImportResult, type CsvImportSchema } from '../src/validate-csv-import.ts';

// Compiled by tsc without running a CSV fixture at module load.
export function assertCsvImportTypes(
  optional: boolean,
  idName: 'id' | 'device',
  dynamicSchema: CsvImportSchema,
  kind: 'text' | 'decimal',
): void {
  const csv = 'id,amount,checked\nA-01,1.50,2024/2/29';
  const result = validateCsvImport(csv, {
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'amount', kind: 'decimal', scale: 2, required: true },
      { name: 'checked', kind: 'date' },
      { name: 'note', kind: 'text', required: false },
    ],
    uniqueBy: 'id',
  });

  for (const { values } of result.validRows) {
    values satisfies { id: string; amount: bigint; checked: string; note: string | null };
    // @ts-expect-error a decimal is returned in integer units
    values.amount satisfies string;
    // @ts-expect-error an optional column can be null
    values.note satisfies string;
    // @ts-expect-error only configured columns appear in successful rows
    values.unconfigured;
  }

  const savedSchema = {
    columns: [{ name: 'maybe', kind: 'decimal', scale: 1, required: false }],
  } as const satisfies CsvImportSchema;
  for (const { values } of validateCsvImport('maybe\n0', savedSchema).validRows) {
    values.maybe satisfies bigint | null;
  }

  const mixed = validateCsvImport(csv, {
    columns: [{ name: idName, kind: 'text' }, { name: 'amount', kind: 'decimal', scale: 2, required: optional }],
  });
  for (const { values } of mixed.validRows) {
    values satisfies { id?: string; device?: string; amount: bigint | null };
    // @ts-expect-error a union of possible names does not guarantee either one
    values.id satisfies string;
  }

  const beforeOrAfter = optional
    ? ([{ name: 'before', kind: 'text' }] as const)
    : ([{ name: 'after', kind: 'decimal', scale: 0 }] as const);
  for (const { values } of validateCsvImport(csv, { columns: beforeOrAfter }).validRows) {
    // @ts-expect-error a field is only present on its matching schema branch
    values.before satisfies string;
    if ('before' in values) values.before satisfies string;
    else values.after satisfies bigint;
  }

  const dynamicKind = validateCsvImport(csv, { columns: [{ name: 'amount', kind, scale: 0 }] });
  for (const { values } of dynamicKind.validRows) {
    values.amount satisfies string | bigint;
    // @ts-expect-error a text or decimal column may contain bigint
    values.amount satisfies string;
  }

  const dynamic: CsvImportResult = validateCsvImport(csv, dynamicSchema);
  for (const { values } of dynamic.validRows) {
    values.configured satisfies string | bigint | null | undefined;
  }
}
