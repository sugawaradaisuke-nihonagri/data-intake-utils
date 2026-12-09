import { previewCsvImport, type CsvImportPreview } from '../src/preview-csv-import.ts';
import type { CsvImportSchema } from '../src/validate-csv-import.ts';

export function assertPreviewTypes(dynamic: CsvImportSchema & { readonly uniqueBy: string }): void {
  const preview = previewCsvImport('id,amount\na,1', 'id,amount\na,2\nb,3', {
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'amount', kind: 'decimal', scale: 2 },
      { name: 'memo', kind: 'text', required: false },
    ],
    uniqueBy: 'id',
  });
  if (preview.ok) {
    for (const row of [...preview.changes.inserted, ...preview.changes.removed]) {
      row.values satisfies { id: string; amount: bigint; memo: string | null };
    }
    for (const { before, after } of preview.changes.updated) {
      before.values.amount satisfies bigint;
      after.values.memo satisfies string | null;
      // @ts-expect-error Decimal units cannot be assigned to a string.
      before.values.amount satisfies string;
      // @ts-expect-error The projection cannot expose an unconfigured column.
      after.values.unconfigured;
    }
  } else {
    preview.issues;
    // @ts-expect-error A failed preview has no changes or counts.
    preview.changes;
  }

  const fallback: CsvImportPreview = previewCsvImport('', '', dynamic);
  if (fallback.ok) {
    for (const row of fallback.changes.inserted) {
      row.values.anyColumn satisfies string | bigint | null | undefined;
    }
  }
}

export function assertPreviewLayoutConsistency(useShort: boolean): void {
  const short = [{ name: 'id', kind: 'text' }, { name: 'status', kind: 'text' }] as const;
  const long = [{ name: 'id', kind: 'text' }, { name: 'total', kind: 'decimal', scale: 2 }] as const;
  const preview = previewCsvImport('', '', { columns: useShort ? short : long, uniqueBy: 'id' });
  if (preview.ok) {
    for (const { before, after } of preview.changes.updated) {
      if ('status' in before.values) before.values.status satisfies string;
      if ('total' in after.values) after.values.total satisfies bigint;
    }
  }

  const mixedChanges = {
    inserted: [],
    updated: [{
      before: { row: 2, values: { id: 'a', status: 'old' } },
      after: { row: 2, values: { id: 'a', total: 10n } },
    }],
    removed: [],
  };
  const summary = { inserted: 0, updated: 1, removed: 0 };
  // @ts-expect-error A preview cannot use different schema branches for different snapshots.
  const incompatible: typeof preview = { ok: true, changes: mixedChanges, summary };
  void incompatible;
}
