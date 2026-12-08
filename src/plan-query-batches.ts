export type QueryBatchOptions = {
  parameter: string;
  maxBytes: number;
  maxItems?: number;
};

export class QueryValueTooLargeError extends RangeError {
  readonly index: number;
  readonly requiredBytes: number;
  readonly maxBytes: number;

  constructor(index: number, requiredBytes: number, maxBytes: number) {
    super(`Value at index ${index} needs ${requiredBytes} URL bytes; limit is ${maxBytes}`);
    this.name = 'QueryValueTooLargeError';
    this.index = index;
    this.requiredBytes = requiredBytes;
    this.maxBytes = maxBytes;
  }
}

/**
 * Plans HTTP(S) URLs with repeated query values, preserving input order and
 * duplicates. The byte budget covers each entire serialized URL, including
 * the origin, existing query and fragment. Existing query text is preserved.
 * The item limit counts the newly appended pairs only. Empty input yields
 * no URLs. If any individual value exceeds the budget, the plan throws.
 *
 * @example planQueryBatches('https://example.invalid/?view=all', ['a', 'b'], {
 *   parameter: 'id', maxBytes: 120,
 * }) // ['https://example.invalid/?view=all&id=a&id=b']
 */
export function planQueryBatches(
  endpoint: string | URL,
  values: readonly string[],
  { parameter, maxBytes, maxItems = Number.MAX_SAFE_INTEGER }: QueryBatchOptions,
): string[] {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError('maxBytes must be a positive safe integer');
  }
  if (!Number.isSafeInteger(maxItems) || maxItems < 1) {
    throw new RangeError('maxItems must be a positive safe integer');
  }
  if (typeof parameter !== 'string') throw new TypeError('parameter must be a string');

  const url = new URL(endpoint);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new TypeError('Expected an HTTP(S) URL');
  }
  const href = url.href;
  const fragmentAt = href.indexOf('#');
  const beforeFragment = fragmentAt === -1 ? href : href.slice(0, fragmentAt);
  const fragment = fragmentAt === -1 ? '' : href.slice(fragmentAt);
  const separator = url.search ? '&' : beforeFragment.endsWith('?') ? '' : '?';
  const prefix = beforeFragment + separator;
  const baseBytes = new TextEncoder().encode(prefix + fragment).byteLength;

  const planned: string[] = [];
  let pairs: string[] = [];
  let batchBytes = baseBytes;
  for (const [index, value] of values.entries()) {
    const pair = new URLSearchParams([[parameter, value]]).toString();
    // URLSearchParams serialization is ASCII, so code units equal UTF-8 bytes.
    const requiredBytes = baseBytes + pair.length;
    if (requiredBytes > maxBytes) throw new QueryValueTooLargeError(index, requiredBytes, maxBytes);
    if (pairs.length && (pairs.length === maxItems || batchBytes + 1 + pair.length > maxBytes)) {
      planned.push(prefix + pairs.join('&') + fragment);
      pairs = [];
      batchBytes = baseBytes;
    }
    batchBytes += pair.length + (pairs.length ? 1 : 0);
    pairs.push(pair);
  }
  if (pairs.length) planned.push(prefix + pairs.join('&') + fragment);
  return planned;
}
