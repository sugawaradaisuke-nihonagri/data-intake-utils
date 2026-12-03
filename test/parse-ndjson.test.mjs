import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNdjson } from '../src/parse-ndjson.ts';

const utf8 = text => new TextEncoder().encode(text);

test('parses byte-by-byte input including a BOM, escaped newline and CRLF', async () => {
  const bytes = utf8('\uFEFF{"label":"青🍋","note":"a\\nb"}\r\n \t\r\nfalse\nnull\n0');
  const chunks = Array.from(bytes, byte => Uint8Array.of(byte));
  assert.deepEqual(await Array.fromAsync(parseNdjson(chunks)), [
    { label: '青🍋', note: 'a\nb' }, false, null, 0,
  ]);
  assert.deepEqual(await Array.fromAsync(parseNdjson([utf8(''), utf8(' \t\r\n')])), []);
});

test('yields the first record before requesting more chunks and closes the source on return', async () => {
  let closed = false;
  let reads = 0;
  async function* source() {
    try {
      reads++;
      yield utf8('1\n');
      reads++;
      yield utf8('2\n');
    } finally {
      closed = true;
    }
  }
  const records = parseNdjson(source());
  assert.deepEqual(await records.next(), { done: false, value: 1 });
  assert.equal(reads, 1);
  await records.return();
  assert.ok(closed);
  assert.equal(reads, 1);
});

test('reports the physical line for malformed JSON and disallows a later BOM', async () => {
  for (const invalid of ['{', '\uFEFF1']) {
    const records = parseNdjson([utf8(`[]\n\n${invalid}`)]);
    assert.deepEqual((await records.next()).value, []);
    await assert.rejects(() => records.next(), /Invalid JSON on line 3/);
  }
});

test('keeps prior records and detects invalid or truncated UTF-8 on its own line', async () => {
  const records = parseNdjson([Uint8Array.of(49, 10, 255, 10)]);
  assert.equal((await records.next()).value, 1);
  await assert.rejects(() => records.next(), /Invalid UTF-8 on line 2/);
  await assert.rejects(() => Array.fromAsync(parseNdjson([utf8('\n"'), Uint8Array.of(0xe3)])),
    /Invalid UTF-8 on line 2/);
});
