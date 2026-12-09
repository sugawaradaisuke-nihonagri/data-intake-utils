import { mapConcurrentSettled, type ConcurrentSettledResult } from '../src/map-concurrent-settled.ts';

export async function assertMapConcurrentSettledTypes(): Promise<void> {
  const outcomes = await mapConcurrentSettled([1, 2], 2, async value => ({ amount: value }));
  outcomes satisfies ConcurrentSettledResult<{ amount: number }>[];
  for (const outcome of outcomes) {
    if (outcome.status === 'fulfilled') {
      outcome.value satisfies { amount: number };
      // @ts-expect-error fulfilled outcomes have no rejection reason
      outcome.reason;
    } else {
      outcome.reason satisfies unknown;
      // @ts-expect-error a thrown value need not be an Error
      outcome.reason satisfies Error;
      // @ts-expect-error rejected outcomes have no fulfilled value
      outcome.value;
    }
  }
}
