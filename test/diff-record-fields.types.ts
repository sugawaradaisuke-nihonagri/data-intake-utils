import { diffRecordFields } from '../src/diff-record-fields.ts';

export function verifyFields(
  before: { label: string; units: bigint; note?: string },
  after: typeof before,
): void {
  for (const change of diffRecordFields(before, after, ['units', 'note'])) {
    if (change.key === 'units') {
      const units: bigint = change.before;
      // @ts-expect-error a unit change cannot be consumed as text
      const text: string = change.after;
      void [units, text];
    } else {
      const note: string | undefined = change.after;
      // @ts-expect-error unselected keys are absent from the union
      const key: 'label' = change.key;
      void [note, key];
    }
  }
  // @ts-expect-error fields must exist on the record's type
  diffRecordFields(before, after, ['unknownField']);
}
