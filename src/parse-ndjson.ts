export class NdjsonLineLimitError extends RangeError {
  readonly line: number;
  readonly maxLineBytes: number;

  constructor(line: number, maxLineBytes: number) {
    super(`NDJSON line ${line} exceeds ${maxLineBytes} UTF-8 bytes`);
    this.name = 'NdjsonLineLimitError';
    this.line = line;
    this.maxLineBytes = maxLineBytes;
  }
}

export type NdjsonOptions = { maxLineBytes?: number };

export type NdjsonRecord = { line: number; value: unknown };

/**
 * Reads one JSON value per line from a UTF-8 byte stream. Records are yielded
 * as they arrive; only the current line is buffered between chunks. Accepts
 * LF, CRLF, a leading UTF-8 BOM and a final line without a newline. Blank
 * lines are skipped but count towards the line number in errors.
 * An optional maxLineBytes limits UTF-8 bytes per physical line, counting an
 * initial BOM and excluding the LF or CRLF separator.
 *
 * @example for await (const value of parseNdjson(byteChunks)) { consume(value); }
 */
export function parseNdjson(
  chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
  options?: NdjsonOptions,
): AsyncGenerator<unknown> {
  return parseNdjsonLines(chunks, value => value, options);
}

/** Yields values with their one-based physical line numbers, counting blank lines. */
export function parseNdjsonRecords(
  chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
  options?: NdjsonOptions,
): AsyncGenerator<NdjsonRecord, void> {
  return parseNdjsonLines(chunks, (value, line) => ({ line, value }), options);
}

async function* parseNdjsonLines<T>(
  chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
  select: (value: unknown, line: number) => T,
  { maxLineBytes }: NdjsonOptions = {},
): AsyncGenerator<Awaited<T>, void> {
  if (maxLineBytes !== undefined && (!Number.isSafeInteger(maxLineBytes) || maxLineBytes < 1)) {
    throw new RangeError('maxLineBytes must be a positive safe integer');
  }
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let lineNumber = 1;
  let fragments: string[] = [];
  let bytesInLine = 0;
  let trailingCR = false;

  function decode(bytes: Uint8Array, end?: 'newline' | 'eof') {
    if (maxLineBytes !== undefined) {
      bytesInLine += bytes.byteLength;
      trailingCR = bytes.byteLength > 0 ? bytes.at(-1) === 0x0d : trailingCR;
      // Across chunks, a trailing CR may still turn into a CRLF separator.
      const separatorCR = end !== 'eof' && trailingCR ? 1 : 0;
      if (bytesInLine - separatorCR > maxLineBytes) {
        throw new NdjsonLineLimitError(lineNumber, maxLineBytes);
      }
    }
    try {
      const text = decoder.decode(bytes, { stream: end === undefined });
      if (text) fragments.push(text);
    } catch (cause) {
      throw new TypeError(`Invalid UTF-8 on line ${lineNumber}`, { cause });
    }
  }

  function finishLine(): unknown {
    let text = fragments.join('');
    fragments = [];
    bytesInLine = 0;
    trailingCR = false;
    if (lineNumber === 1 && text.startsWith('\uFEFF')) text = text.slice(1);
    if (/^[ \t\r]*$/.test(text)) return undefined;
    try {
      return JSON.parse(text);
    } catch (cause) {
      throw new SyntaxError(`Invalid JSON on line ${lineNumber}`, { cause });
    }
  }

  for await (const chunk of chunks) {
    let start = 0;
    while (start < chunk.length) {
      // A newline byte cannot be part of a multibyte UTF-8 character.
      const end = chunk.indexOf(0x0a, start);
      if (end === -1) {
        decode(chunk.subarray(start));
        break;
      }
      decode(chunk.subarray(start, end), 'newline');
      const value = finishLine();
      if (value !== undefined) yield select(value, lineNumber);
      lineNumber++;
      start = end + 1;
    }
  }
  decode(new Uint8Array(), 'eof');
  const last = finishLine();
  if (last !== undefined) yield select(last, lineNumber);
}
