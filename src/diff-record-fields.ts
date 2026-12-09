export type RecordFieldChange<Row, Keys extends keyof Row = keyof Row> = {
  [Key in Keys]-?: { key: Key; before: Row[Key]; after: Row[Key] };
}[Keys];

/**
 * Compares explicitly selected fields with Object.is. The field name narrows
 * both values to that field's type. A field is reported once in selection order.
 * Nested values compare by identity. A missing optional field reads as undefined.
 */
export function diffRecordFields<Row extends object, const Key extends keyof Row>(
  before: Row,
  after: Row,
  keys: readonly Key[],
): RecordFieldChange<Row, Key>[] {
  const changes: RecordFieldChange<Row, Key>[] = [];
  for (const key of new Set(keys)) {
    const oldValue = before[key];
    const newValue = after[key];
    if (!Object.is(oldValue, newValue)) {
      // Both values were read through this exact key. The mapped union keeps
      // that relationship when the caller narrows a change by key.
      changes.push({ key, before: oldValue, after: newValue } as RecordFieldChange<Row, Key>);
    }
  }
  return changes;
}
