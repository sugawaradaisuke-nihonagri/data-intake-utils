import { CsvSyntaxError, parseCsvLines } from './parse-records.ts';

const DEFAULT_MAX_RECORD_BYTES = 1024 * 1024;
const QUOTE = 0x22;
const CR = 0x0d;
const LF = 0x0a;

export class CsvRecordLimitError extends RangeError {
  readonly row: number;
  readonly maxRecordBytes: number;

  constructor(row: number, maxRecordBytes: number) {
    super(`CSV record ${row} exceeds ${maxRecordBytes} UTF-8 bytes`);
    this.name = 'CsvRecordLimitError';
    this.row = row;
    this.maxRecordBytes = maxRecordBytes;
  }
}

export class CsvEncodingError extends TypeError {
  readonly row: number;

  constructor(row: number, cause: unknown) {
    super(`Invalid UTF-8 in CSV record ${row}`, { cause });
    this.name = 'CsvEncodingError';
    this.row = row;
  }
}

/**
 * Yields strict CSV records from UTF-8 chunks. Buffers at most one record
 * beyond the source's current chunk. LF, CR and CRLF are record separators
 * outside quotes. Error row numbers include the header and blank records.
 * maxRecordBytes defaults to 1 MiB, counting any BOM but excluding the
 * record separator. Embedded newlines inside quotes count as record bytes.
 *
 * @example for await (const row of parseCsvStream(chunks)) { consume(row); }
 */
export async function* parseCsvStream(
  chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
  { maxRecordBytes = DEFAULT_MAX_RECORD_BYTES }: { maxRecordBytes?: number } = {},
): AsyncGenerator<string[], void> {
  if (!Number.isSafeInteger(maxRecordBytes) || maxRecordBytes < 1) {
    throw new RangeError('maxRecordBytes must be a positive safe integer');
  }

  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let rowNumber = 1;
  let inQuotes = false;
  let skipLF = false;
  let bytesInRecord = 0;
  let fragments: string[] = [];

  function append(bytes: Uint8Array, more: boolean) {
    bytesInRecord += bytes.length;
    try {
      const text = decoder.decode(bytes, { stream: more });
      if (text) fragments.push(text);
    } catch (error) {
      throw new CsvEncodingError(rowNumber, error);
    }
  }

  function finishRecord(terminated: boolean): string[] | undefined {
    const text = fragments.join('');
    fragments = [];
    bytesInRecord = 0;
    try {
      // A terminator distinguishes an empty final buffer from a blank record.
      return parseCsvLines(terminated ? text + '\n' : text, {
        strict: true,
        stripInitialBom: rowNumber === 1,
      })[0];
    } catch (error) {
      if (error instanceof CsvSyntaxError) throw new CsvSyntaxError(rowNumber);
      throw error;
    }
  }

  for await (const chunk of chunks) {
    let start = 0;
    for (let index = 0; index < chunk.length; index++) {
      const byte = chunk[index]!;
      if (skipLF) {
        skipLF = false;
        if (byte === LF) {
          start = index + 1;
          continue;
        }
      }
      // Adjacent escaped quotes toggle twice. Strict parsing of the framed
      // record checks where quote bytes can occur.
      if (byte === QUOTE) inQuotes = !inQuotes;
      if (!inQuotes && (byte === CR || byte === LF)) {
        append(chunk.subarray(start, index), false);
        const record = finishRecord(true);
        rowNumber++;
        skipLF = byte === CR;
        start = index + 1;
        if (record) yield record;
      } else if (index - start >= maxRecordBytes - bytesInRecord) {
        throw new CsvRecordLimitError(rowNumber, maxRecordBytes);
      }
    }
    if (start < chunk.length) append(chunk.subarray(start), true);
  }

  append(new Uint8Array(), false);
  const finalRecord = finishRecord(false);
  if (finalRecord) yield finalRecord;
}
