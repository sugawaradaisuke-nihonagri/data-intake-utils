import { parseNdjsonRecords, type NdjsonOptions } from './parse-ndjson.ts';

export class NdjsonDecodeError extends Error {
  readonly line: number;

  constructor(line: number, cause: unknown) {
    super(`Invalid NDJSON value on line ${line}`, { cause });
    this.name = 'NdjsonDecodeError';
    this.line = line;
  }
}

/**
 * Reads NDJSON with a caller-supplied runtime decoder accepting unknown JSON.
 * The decoder returns a validated value or throws. Decoder failures carry
 * their physical line and original cause. Parsing errors propagate directly.
 */
export async function* parseNdjsonAs<T>(
  chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
  decode: (value: unknown, line: number) => T | PromiseLike<T>,
  options?: NdjsonOptions,
): AsyncGenerator<Awaited<T>, void> {
  for await (const { line, value } of parseNdjsonRecords(chunks, options)) {
    let decoded: Awaited<T>;
    try {
      decoded = await decode(value, line);
    } catch (cause) {
      throw new NdjsonDecodeError(line, cause);
    }
    yield decoded;
  }
}
