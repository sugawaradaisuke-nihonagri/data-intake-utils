import assert from 'node:assert/strict';
import test from 'node:test';
import { NdjsonDecodeError, parseNdjsonAs } from '../src/parse-ndjson-as.ts';
import { NdjsonLineLimitError, parseNdjsonRecords } from '../src/parse-ndjson.ts';

const utf8 = text => new TextEncoder().encode(text);

test('decodes lazily and provides physical line numbers after blank lines', async () => {
  let closed = false;
  const lines = [];
  async function* source() {
    try {
      yield utf8('\uFEFF\n\r\n{"id":"青"}\r\n{"id":"緑"}\n');
      assert.fail('breaking the consumer should not pull another chunk');
    } finally {
      closed = true;
    }
  }
  const values = parseNdjsonAs(source(), async (row, line) => {
    lines.push(line);
    return row.id;
  });
  assert.deepEqual(await values.next(), { value: '青', done: false });
  assert.deepEqual(lines, [3]);
  await values.return();
  assert.equal(closed, true);
});

test('attaches the decoder cause to its line and closes the source', async () => {
  const reason = new TypeError('expected an object');
  let closed = false;
  function* source() {
    try {
      yield utf8('{}\n\ntrue\n');
      assert.fail('a decoder failure should not pull another chunk');
    } finally {
      closed = true;
    }
  }
  const values = parseNdjsonAs(source(), row => {
    if (typeof row !== 'object') throw reason;
    return row;
  });
  assert.deepEqual(await values.next(), { value: {}, done: false });
  await assert.rejects(() => values.next(), error =>
    error instanceof NdjsonDecodeError && error.line === 3 && error.cause === reason);
  assert.equal(closed, true);
});

test('preserves parser errors and honors the byte limit', async () => {
  const neverDecode = () => assert.fail('invalid data reached the decoder');
  await assert.rejects(() => parseNdjsonAs([utf8('{')], neverDecode).next(), SyntaxError);
  await assert.rejects(
    () => parseNdjsonAs([utf8('10')], neverDecode, { maxLineBytes: 1 }).next(),
    NdjsonLineLimitError,
  );
});

test('records include line metadata even for an unterminated final value', async () => {
  assert.deepEqual(await Array.fromAsync(parseNdjsonRecords([utf8('null\n\nfalse')])), [
    { line: 1, value: null },
    { line: 3, value: false },
  ]);
});
