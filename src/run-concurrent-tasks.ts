import { mapConcurrent } from './map-concurrent.ts';

export type ConcurrentTask = (signal: AbortSignal | undefined) => unknown;

/** The awaited value at each position of a fixed tuple or a dynamic array. */
export type ConcurrentTaskResults<Tasks extends readonly ConcurrentTask[]> = {
  -readonly [Index in keyof Tasks]: Awaited<ReturnType<Tasks[Index]>>;
};

/**
 * Starts at most `limit` tasks at once and returns their values in input order.
 * Fixed tuples preserve the result type of each task. On failure or cancellation,
 * the queue stops and the promise rejects after already running tasks have drained.
 * A task can use the provided signal to cancel its own work.
 */
export function runConcurrentTasks<const Tasks extends readonly ConcurrentTask[]>(
  tasks: Tasks,
  limit: number,
  options?: { signal?: AbortSignal },
): Promise<ConcurrentTaskResults<Tasks>>;
export async function runConcurrentTasks(
  tasks: readonly ConcurrentTask[],
  limit: number,
  options?: { signal?: AbortSignal },
): Promise<unknown[]> {
  const signal = options?.signal;
  // Fix the task-to-result mapping before invoking any task.
  return mapConcurrent(tasks.slice(), limit, task => task(signal), signal ? { signal } : undefined);
}
