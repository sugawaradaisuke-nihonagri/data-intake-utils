export type JsonValue =
  | null | boolean | number | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/**
 * Builds JSON array request bodies under a UTF-8 byte limit, including the
 * brackets and commas. Pass each returned string directly as a request body.
 * Values are serialized once with JSON.stringify and keep their input order.
 * Empty input produces no requests. An item that cannot fit alone is rejected.
 *
 * @example buildJsonBatches(['a', 'b', 'c'], 9) // ['["a","b"]', '["c"]']
 */
export function buildJsonBatches(values: readonly JsonValue[], maxBytes: number): string[] {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 2) {
    throw new RangeError('maxBytes must be a safe integer of at least 2');
  }

  const encoder = new TextEncoder();
  const bodies: string[] = [];
  let items: string[] = [];
  let bytes = 2; // Opening and closing brackets.
  for (const [index, value] of values.entries()) {
    const item = JSON.stringify(value);
    if (item === undefined) throw new TypeError(`Item at index ${index} is not a JSON value`);
    const itemBytes = encoder.encode(item).byteLength;
    if (2 + itemBytes > maxBytes) {
      throw new RangeError(`Item at index ${index} needs ${2 + itemBytes} bytes in an array; limit is ${maxBytes}`);
    }
    if (items.length && bytes + 1 + itemBytes > maxBytes) {
      bodies.push(`[${items.join(',')}]`);
      items = [];
      bytes = 2;
    }
    bytes += itemBytes + (items.length ? 1 : 0);
    items.push(item);
  }
  if (items.length) bodies.push(`[${items.join(',')}]`);
  return bodies;
}
