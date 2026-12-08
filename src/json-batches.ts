export type JsonValue =
  | null | boolean | number | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/**
 * Builds JSON array request bodies under a UTF-8 byte limit, including the
 * brackets and commas. Returns the whole plan or throws before returning it.
 *
 * @example buildJsonBatches(['a', 'b', 'c'], 9) // ['["a","b"]', '["c"]']
 */
export function buildJsonBatches(values: readonly JsonValue[], maxBytes: number): string[] {
  return Array.from(iterateJsonBatches(values, maxBytes));
}

/**
 * Yields UTF-8 byte-bounded JSON array bodies in input order, serializing each
 * value once. An empty input yields no bodies. To find a boundary, the iterator
 * may read one value from the next batch before yielding the previous one.
 *
 * An error can surface after earlier bodies have been consumed. Use
 * buildJsonBatches to validate every item before using any body.
 */
export function* iterateJsonBatches(values: Iterable<JsonValue>, maxBytes: number): Generator<string, void> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 2) {
    throw new RangeError('maxBytes must be a safe integer of at least 2');
  }

  const encoder = new TextEncoder();
  let items: string[] = [];
  let bytes = 2; // Opening and closing brackets.
  let index = 0;
  for (const value of values) {
    const item = JSON.stringify(value);
    if (item === undefined) throw new TypeError(`Item at index ${index} is not a JSON value`);
    const itemBytes = encoder.encode(item).byteLength;
    if (2 + itemBytes > maxBytes) {
      throw new RangeError(`Item at index ${index} needs ${2 + itemBytes} bytes in an array; limit is ${maxBytes}`);
    }
    if (items.length && bytes + 1 + itemBytes > maxBytes) {
      const body = `[${items.join(',')}]`;
      items = [];
      bytes = 2;
      yield body;
    }
    bytes += itemBytes + (items.length ? 1 : 0);
    items.push(item);
    index++;
    if (bytes === maxBytes) {
      const body = `[${items.join(',')}]`;
      items = [];
      bytes = 2;
      yield body;
    }
  }
  if (items.length) yield `[${items.join(',')}]`;
}
