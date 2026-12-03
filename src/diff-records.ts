export type RecordChanges<T> = {
  inserted: T[];
  updated: { before: T; after: T }[];
  removed: T[];
};

function indexRecords<T, K>(
  records: readonly T[],
  keyOf: (record: T) => K,
  snapshot: string,
): Map<K, T> {
  const byKey = new Map<K, T>();
  for (const [index, record] of records.entries()) {
    const key = keyOf(record);
    if (byKey.has(key)) throw new Error(`Duplicate key in ${snapshot} snapshot at row ${index + 1}`);
    byKey.set(key, record);
  }
  return byKey;
}

/**
 * Compares two snapshots using unique Map keys and a caller-defined equality check.
 * Inserts and updates follow the after snapshot; removals follow the before snapshot.
 * Reordering rows alone produces no changes. The result references the original records.
 *
 * @example diffRecords(oldRows, newRows, row => row.id, (a, b) => a.label === b.label)
 */
export function diffRecords<T, K>(
  before: readonly T[],
  after: readonly T[],
  keyOf: (record: T) => K,
  equal: (before: T, after: T) => boolean,
): RecordChanges<T> {
  const oldRecords = indexRecords(before, keyOf, 'before');
  const newRecords = indexRecords(after, keyOf, 'after');
  const changes: RecordChanges<T> = { inserted: [], updated: [], removed: [] };

  for (const [key, record] of newRecords) {
    if (!oldRecords.has(key)) {
      changes.inserted.push(record);
      continue;
    }
    const previous = oldRecords.get(key)!;
    if (!equal(previous, record)) changes.updated.push({ before: previous, after: record });
  }

  for (const [key, record] of oldRecords) {
    if (!newRecords.has(key)) changes.removed.push(record);
  }
  return changes;
}
