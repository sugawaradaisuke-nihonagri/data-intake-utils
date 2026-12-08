/**
 * Maps input rows with at most `limit` callbacks in flight, preserving input order.
 * On failure or abort, no more callbacks are started and workers drain the calls
 * already in flight before rejecting with the first observed error or abort reason.
 * Callbacks can use the same signal to cancel their own operations.
 *
 * @example const rows = await mapConcurrent(ids, 4, id => loadRow(id));
 */
export async function mapConcurrent<T, U>(
  items: readonly T[],
  limit: number,
  map: (item: T, index: number) => U | PromiseLike<U>,
  { signal }: { signal?: AbortSignal } = {},
): Promise<U[]> {
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new RangeError('limit must be a positive safe integer');
  }
  signal?.throwIfAborted();
  const results = new Array<U>(items.length);
  let next = 0;
  let failed = false;
  let firstError: unknown;

  function fail(error: unknown): void {
    if (failed) return;
    failed = true;
    firstError = error;
  }

  function onAbort(): void {
    if (signal?.aborted) fail(signal.reason);
  }

  async function worker(): Promise<void> {
    while (!failed && next < results.length) {
      const index = next++;
      try {
        signal?.throwIfAborted();
        results[index] = await map(items[index]!, index);
      } catch (error) {
        onAbort();
        fail(error);
      }
    }
  }

  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    if (failed) throw firstError;
    signal?.throwIfAborted();
    return results;
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}
