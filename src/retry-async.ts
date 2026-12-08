export type RetryOptions = {
  /** Called only if another attempt is available. The attempt number starts at 1. */
  shouldRetry: (error: unknown, attempt: number) => boolean;
  /** Total attempts, including the first one. Default: 3. */
  maxAttempts?: number;
  /** Delay before the first retry. Default: 100 milliseconds. */
  initialDelayMs?: number;
  /** Maximum retry delay, including the first. Default: 10,000 milliseconds. */
  maxDelayMs?: number;
  signal?: AbortSignal;
};

const MAX_TIMER_MS = 2_147_483_647;

function validDelay(delay: number): boolean {
  return Number.isInteger(delay) && delay >= 0 && delay <= MAX_TIMER_MS;
}

function pause(delayMs: number, signal: AbortSignal | undefined): Promise<void> {
  signal?.throwIfAborted();
  if (delayMs === 0) return Promise.resolve();

  return new Promise((resolve, reject) => {
    function abort() {
      if (!signal?.aborted) return;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, delayMs);
    signal?.addEventListener('abort', abort);
  });
}

/**
 * Retries explicitly classified transient errors with capped exponential backoff.
 * Attempts never overlap. Only use with operations safe to repeat. Abort cancels
 * the wait and stops further attempts. An in-flight operation receives the signal
 * and must cooperate to stop early. Exhaustion throws the last operation error.
 */
export async function retryAsync<T>(
  operation: (attempt: number, signal: AbortSignal | undefined) => T | PromiseLike<T>,
  { shouldRetry, maxAttempts = 3, initialDelayMs = 100, maxDelayMs = 10_000, signal }: RetryOptions,
): Promise<T> {
  if (typeof shouldRetry !== 'function') throw new TypeError('shouldRetry must be a function');
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError('maxAttempts must be a positive safe integer');
  }
  if (!validDelay(initialDelayMs) || !validDelay(maxDelayMs)) {
    throw new RangeError(`Retry delays must be integers from 0 to ${MAX_TIMER_MS} milliseconds`);
  }

  let delayMs = Math.min(initialDelayMs, maxDelayMs);
  for (let attempt = 1; ; attempt++) {
    signal?.throwIfAborted();
    let result: T;
    try {
      result = await operation(attempt, signal);
    } catch (error) {
      signal?.throwIfAborted();
      if (attempt === maxAttempts || !shouldRetry(error, attempt)) throw error;
      await pause(delayMs, signal);
      delayMs = Math.min(delayMs * 2, maxDelayMs);
      continue;
    }
    signal?.throwIfAborted();
    return result;
  }
}
