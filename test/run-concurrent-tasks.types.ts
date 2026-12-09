import { runConcurrentTasks } from '../src/run-concurrent-tasks.ts';

export async function assertConcurrentTaskTypes(signal: AbortSignal): Promise<void> {
  const [count, label, summary] = await runConcurrentTasks([
    () => 42,
    async () => 'accepted',
    currentSignal => ({ cancelled: currentSignal?.aborted ?? false }),
  ], 2, { signal });

  count satisfies number;
  label satisfies string;
  summary satisfies { cancelled: boolean };
  // @ts-expect-error numeric output stays at its original position
  count satisfies string;
  // @ts-expect-error the object stays at its original position
  summary satisfies boolean;

  const tuple = await runConcurrentTasks([() => Promise.resolve(1n), () => null] as const, 1);
  tuple satisfies [bigint, null];
  // @ts-expect-error the tuple has no third slot
  tuple[2];

  const source: readonly (() => Promise<number> | string)[] = [async () => 3, () => 'name'];
  const list = await runConcurrentTasks(source, 3);
  list satisfies (number | string)[];
  // @ts-expect-error a dynamic array does not guarantee a tuple of known length
  list satisfies [number, string];

  const empty = await runConcurrentTasks([], 1);
  empty satisfies [];

  // @ts-expect-error every entry must be a callable task
  await runConcurrentTasks([Promise.resolve(10)], 1);
}
