import { encodeCsvImportRows } from '../src/encode-csv-import-rows.ts';
import { buildJsonBatches } from '../src/json-batches.ts';
import type { CsvImportRow, CsvImportSchema } from '../src/validate-csv-import.ts';
import { validateCsvImport } from '../src/validate-csv-import.ts';

export function verifyTransport(csv: string, dynamicSchema: CsvImportSchema): void {
  const exact = validateCsvImport(csv, {
    columns: [{ name: 'id', kind: 'text' }, { name: 'units', kind: 'decimal', scale: 2 }],
  });
  const rows = encodeCsvImportRows(exact.validRows);
  const units: `${bigint}` = rows[0]!.values.units;
  // @ts-expect-error JSON output does not have bigint units
  const previous: bigint = rows[0]!.values.units;
  buildJsonBatches(rows, 512);
  const dynamic: CsvImportRow[] = validateCsvImport(csv, dynamicSchema).validRows;
  buildJsonBatches(encodeCsvImportRows(dynamic), 512);
  void [units, previous];
}
