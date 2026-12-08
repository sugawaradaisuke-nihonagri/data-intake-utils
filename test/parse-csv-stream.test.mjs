import assert from 'node:assert/strict';
import test from 'node:test';
import { CsvEncodingError, CsvRecordLimitError, parseCsvStream } from '../src/parse-csv-stream.ts';
import { CsvSyntaxError, parseCsvLines } from '../src/parse-records.ts';

const utf8 = text => new TextEncoder().encode(text);

test('streams quoted CSV records across every byte boundary', async () => {
  const text = '\uFEFF"項目",memo\r\n"青🍋,空","first\r\nthen ""two"""\r\n\uFEFFfield,tail\r\r\n"last",';
  const bytes = utf8(text);
  const expected = [
    ['項目', 'memo'],
    ['青🍋,空', 'first\r\nthen "two"'],
    ['\uFEFFfield', 'tail'],
    [''],
    ['last', ''],
  ];
  assert.deepEqual(parseCsvLines(text, { strict: true }), expected);
  for (let split = 0; split <= bytes.length; split++) {
    const chunks = [bytes.subarray(0, split), bytes.subarray(split)];
    assert.deepEqual(await Array.fromAsync(parseCsvStream(chunks)), expected, `split at byte ${split}`);
  }
  assert.deepEqual(await Array.fromAsync(parseCsvStream(
    Array.from(bytes, byte => Uint8Array.of(byte)),
  )), expected);
});

test('preserves blank records and only strips a BOM from the start of the file', async () => {
  for (const [text, expected] of [
    ['', []],
    ['\uFEFF', []],
    ['\uFEFF\n', [['']]],
    ['\r\n', [['']]],
    ['x\n\uFEFF', [['x'], ['\uFEFF']]],
    ['"\uFEFF"\r\n,\r', [['\uFEFF'], ['', '']]],
  ]) {
    assert.deepEqual(await Array.fromAsync(parseCsvStream([utf8(text)])), expected);
  }
});

test('stops reading when the consumer returns', async () => {
  let reads = 0;
  let closed = false;
  async function* source() {
    try {
      reads++;
      yield utf8('first\r');
      reads++;
      yield utf8('\nsecond\n');
    } finally {
      closed = true;
    }
  }
  const records = parseCsvStream(source());
  assert.deepEqual(await records.next(), { done: false, value: ['first'] });
  await records.return();
  assert.equal(closed, true);
  assert.equal(reads, 1);
});

test('keeps prior records and reports malformed quoting with the logical row', async () => {
  for (const invalid of ['a"b"', '"unclosed\nvalue', '"a"x', '\uFEFF"bare"']) {
    const records = parseCsvStream([utf8(`"first\nline"\r\n\r\n${invalid}`)]);
    assert.deepEqual((await records.next()).value, ['first\nline']);
    assert.deepEqual((await records.next()).value, ['']);
    await assert.rejects(() => records.next(), error => error instanceof CsvSyntaxError && error.row === 3);
  }
});

test('rejects invalid or truncated UTF-8 without dropping earlier records', async () => {
  const records = parseCsvStream([utf8('first\n'), Uint8Array.of(0xff)]);
  assert.deepEqual((await records.next()).value, ['first']);
  await assert.rejects(() => records.next(), error => error instanceof CsvEncodingError && error.row === 2);
  const truncated = parseCsvStream([Uint8Array.of(0xe3)]);
  await assert.rejects(() => truncated.next(), { name: 'CsvEncodingError', row: 1 });
});

test('enforces exact byte limits excluding only the record separator', async () => {
  const first = '"青\r\n"';
  const limit = utf8(first).length;
  assert.deepEqual(await Array.fromAsync(parseCsvStream(
    [utf8(first), utf8('\r'), utf8('\nabc')],
    { maxRecordBytes: limit },
  )), [['青\r\n'], ['abc']]);
  await assert.rejects(() => Array.fromAsync(parseCsvStream([utf8(first)], { maxRecordBytes: limit - 1 })),
    { name: 'CsvRecordLimitError', row: 1, maxRecordBytes: limit - 1 });
  await assert.rejects(() => Array.fromAsync(parseCsvStream([utf8('\uFEFFa')], { maxRecordBytes: 3 })),
    CsvRecordLimitError);
});

test('rejects over-limit records without asking for another chunk', async () => {
  let closed = false;
  async function* source() {
    try {
      yield utf8('ok\nabc');
      yield utf8('d');
      assert.fail('source requested another chunk');
    } finally {
      closed = true;
    }
  }
  const records = parseCsvStream(source(), { maxRecordBytes: 3 });
  assert.deepEqual(await records.next(), { done: false, value: ['ok'] });
  await assert.rejects(() => records.next(), { name: 'CsvRecordLimitError', row: 2, maxRecordBytes: 3 });
  assert.equal(closed, true);
});

test('validates the byte limit before reading input', async () => {
  function* source() {
    assert.fail('source was read');
  }
  for (const limit of [0, -1, 1.25, NaN, Infinity]) {
    await assert.rejects(() => parseCsvStream(source(), { maxRecordBytes: limit }).next(), /positive safe integer/);
  }
});
