/**
 * Reads one JSON value per line from a UTF-8 byte stream. Records are yielded
 * as they arrive; only the current line is buffered between chunks. Accepts
 * LF, CRLF, a leading UTF-8 BOM and a final line without a newline. Blank
 * lines are skipped but count towards the line number in errors.
 *
 * @example for await (const value of parseNdjson(byteChunks)) { consume(value); }
 */
export async function* parseNdjson(
  chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
): AsyncGenerator<unknown> {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let lineNumber = 1;
  let fragments: string[] = [];

  function decode(bytes: Uint8Array, more: boolean) {
    try {
      const text = decoder.decode(bytes, { stream: more });
      if (text) fragments.push(text);
    } catch (cause) {
      throw new TypeError(`Invalid UTF-8 on line ${lineNumber}`, { cause });
    }
  }

  function finishLine(): unknown {
    let text = fragments.join('');
    fragments = [];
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
        decode(chunk.subarray(start), true);
        break;
      }
      decode(chunk.subarray(start, end), false);
      const value = finishLine();
      if (value !== undefined) yield value;
      lineNumber++;
      start = end + 1;
    }
  }
  decode(new Uint8Array(), false);
  const last = finishLine();
  if (last !== undefined) yield last;
}
