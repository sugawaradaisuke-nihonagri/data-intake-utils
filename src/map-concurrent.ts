/**
 * Maps input rows with at most `limit` callbacks in flight, preserving input order.
 * After a callback fails, workers finish the calls already in flight and the result
 * rejects with the first observed error. No further callbacks are started.
 *
 * @example const rows = await mapConcurrent(ids, 4, id => loadRow(id));
 */
export async function mapConcurrent<T, U>(
  items: readonly T[],
  limit: number,
  map: (item: T, index: number) => U | PromiseLike<U>,
): Promise<U[]> {
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new RangeError('limit must be a positive safe integer');
  }
  const results = new Array<U>(items.length);
  let next = 0;
  let failed = false;
  let firstError: unknown;

  async function worker(): Promise<void> {
    while (!failed && next < results.length) {
      const index = next++;
      try {
        results[index] = await map(items[index]!, index);
      } catch (error) {
        if (!failed) {
          failed = true;
          firstError = error;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (failed) throw firstError;
  return results;
}
