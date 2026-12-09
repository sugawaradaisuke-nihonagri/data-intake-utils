import { defineCsvImportSchema } from '../src/define-csv-import-schema.ts';
import { validateCsvImport, type CsvImportSchema } from '../src/validate-csv-import.ts';

export function assertSchemaTypes(dynamic: CsvImportSchema): void {
  const schema = defineCsvImportSchema({
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'amount', kind: 'decimal', scale: 2 },
      { name: 'memo', kind: 'text', required: false },
    ],
    uniqueBy: 'id',
  });
  schema.uniqueBy satisfies 'id';
  schema.columns[1].name satisfies 'amount';
  for (const row of validateCsvImport('id,amount\na,1', schema).validRows) {
    row.values satisfies { id: string; amount: bigint; memo: string | null };
  }

  // @ts-expect-error The ID column does not exist.
  defineCsvImportSchema({ columns: schema.columns, uniqueBy: 'typo' });
  // @ts-expect-error Decimal columns cannot identify rows.
  defineCsvImportSchema({ columns: schema.columns, uniqueBy: 'amount' });
  // @ts-expect-error Optional text columns cannot identify every row.
  defineCsvImportSchema({ columns: schema.columns, uniqueBy: 'memo' });

  defineCsvImportSchema({ columns: schema.columns });
  defineCsvImportSchema(dynamic) satisfies CsvImportSchema;
  defineCsvImportSchema({ columns: dynamic.columns, uniqueBy: 'from-configuration' });
}

export function assertSchemaAlternatives(useItem: boolean, name: 'item' | 'device', required: boolean): void {
  const item = { columns: [{ name: 'item', kind: 'text' }], uniqueBy: 'item' } as const;
  const device = { columns: [{ name: 'device', kind: 'text' }], uniqueBy: 'device' } as const;

  defineCsvImportSchema(useItem ? item : device);

  const columns = useItem ? item.columns : device.columns;
  // @ts-expect-error One layout does not provide the configured ID.
  defineCsvImportSchema({ columns, uniqueBy: 'item' });
  // @ts-expect-error A union of possible names does not guarantee this key.
  defineCsvImportSchema({ columns: [{ name, kind: 'text' }], uniqueBy: 'device' });
  // @ts-expect-error A runtime flag may make the ID optional.
  defineCsvImportSchema({ columns: [{ name: 'item', kind: 'text', required }], uniqueBy: 'item' });
  const nullable = useItem ? { name: 'item', kind: 'text' } as const
    : { name: 'item', kind: 'text', required: false } as const;
  // @ts-expect-error A union member that may be optional cannot guarantee an ID.
  defineCsvImportSchema({ columns: [nullable], uniqueBy: 'item' });
}
