import { mapConcurrent } from './map-concurrent.ts';

export type ConcurrentSettledResult<Value> =
  | { status: 'fulfilled'; value: Value }
  | { status: 'rejected'; reason: unknown };

/**
 * Runs at most `limit` callbacks at once and returns one outcome per input, in order.
 * A callback failure is recorded in its outcome so other items can continue.
 * Aborting stops new calls and rejects the batch after active calls have settled.
 */
export function mapConcurrentSettled<Item, Output>(
  items: readonly Item[],
  limit: number,
  map: (item: Item, index: number) => Output | PromiseLike<Output>,
  options?: { signal?: AbortSignal },
): Promise<ConcurrentSettledResult<Awaited<Output>>[]> {
  return mapConcurrent(items, limit, async (item, index): Promise<ConcurrentSettledResult<Awaited<Output>>> => {
    try {
      return { status: 'fulfilled', value: await map(item, index) };
    } catch (reason) {
      return { status: 'rejected', reason };
    }
  }, options);
}
