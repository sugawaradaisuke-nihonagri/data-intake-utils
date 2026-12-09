import { diffRecords, type RecordChanges } from './diff-records.ts';
import {
  validateCsvImport,
  type CsvImportIssue,
  type CsvImportRow,
  type CsvImportSchema,
  type CsvImportValues,
} from './validate-csv-import.ts';

export type CsvSnapshotIssue = {
  snapshot: 'before' | 'after';
  issue: CsvImportIssue;
};

// Distribute over possible layouts so a successful preview uses one layout
// consistently for inserts, updates and removals across both snapshots.
type SuccessfulPreview<Values> = Values extends unknown ? {
  ok: true;
  changes: RecordChanges<CsvImportRow<Values>>;
  summary: { inserted: number; updated: number; removed: number };
} : never;

export type CsvImportPreview<Values = CsvImportRow['values']> =
  | { ok: false; issues: CsvSnapshotIssue[] }
  | SuccessfulPreview<Values>;

/**
 * Compares two full CSV snapshots by their required text ID column.
 * Both snapshots must pass validation in full before calculating any changes.
 * A literal schema supplies the value types for every row in the preview.
 * Removals describe records absent from the new snapshot. Review them before
 * applying any changes. An intentional empty snapshot must retain its header.
 */
export function previewCsvImport<const Schema extends CsvImportSchema & { readonly uniqueBy: string }>(
  beforeCsv: string,
  afterCsv: string,
  schema: Schema,
): CsvImportPreview<CsvImportValues<Schema>>;
export function previewCsvImport(
  beforeCsv: string,
  afterCsv: string,
  schema: CsvImportSchema & { readonly uniqueBy: string },
): CsvImportPreview {
  const idColumn = schema.uniqueBy;
  if (typeof idColumn !== 'string') throw new TypeError('A snapshot requires a uniqueBy column');

  const before = validateCsvImport(beforeCsv, schema);
  const after = validateCsvImport(afterCsv, schema);
  const issues: CsvSnapshotIssue[] = [
    ...before.issues.map(issue => ({ snapshot: 'before' as const, issue })),
    ...after.issues.map(issue => ({ snapshot: 'after' as const, issue })),
  ];
  if (issues.length > 0) return { ok: false, issues };

  const changes = diffRecords(before.validRows, after.validRows, row => row.values[idColumn],
    (oldRow, newRow) => schema.columns.every(({ name }) => oldRow.values[name] === newRow.values[name]));

  return {
    ok: true,
    changes,
    summary: {
      inserted: changes.inserted.length,
      updated: changes.updated.length,
      removed: changes.removed.length,
    },
  };
}
