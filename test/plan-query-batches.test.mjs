import assert from 'node:assert/strict';
import test from 'node:test';

import { planQueryBatches, QueryValueTooLargeError } from '../src/plan-query-batches.ts';

const size = url => new TextEncoder().encode(url).byteLength;

test('counts the serialized URL, including encoded multibyte values, origin and fragment', () => {
  const endpoint = new URL('HTTPS://BÜCHER.example:443/備品?view=all%20items#概要');
  const originalHref = endpoint.href;
  const expected = 'https://xn--bcher-kva.example/%E5%82%99%E5%93%81'
    + '?view=all%20items&item+id=%E9%9D%92+%23%26%2B%7E#%E6%A6%82%E8%A6%81';
  assert.deepEqual(planQueryBatches(endpoint, ['青 #&+~'], {
    parameter: 'item id',
    maxBytes: size(expected),
  }), [expected]);
  assert.equal(endpoint.href, originalHref);
  assert.equal(new URL(expected).searchParams.get('item id'), '青 #&+~');
});

test('splits at the exact separator boundary and preserves all occurrences', () => {
  const endpoint = 'https://example.invalid/inventory?keep=a%20b&id=old';
  const expectedFirst = endpoint + '&id=a&id=a';
  const onlyLast = endpoint + '&id=';
  const options = { parameter: 'id', maxBytes: size(expectedFirst) };
  assert.deepEqual(planQueryBatches(endpoint, ['a', 'a', ''], options), [expectedFirst, onlyLast]);
  assert.deepEqual(planQueryBatches(endpoint, ['a', 'a', ''], { ...options, maxItems: 1 }), [
    endpoint + '&id=a',
    endpoint + '&id=a',
    onlyLast,
  ]);
  assert.deepEqual(new URL(expectedFirst).searchParams.getAll('id'), ['old', 'a', 'a']);
});

test('preserves existing query spellings and empty query or fragment markers', () => {
  const options = { parameter: 'ref', maxBytes: 500 };
  assert.deepEqual(planQueryBatches('https://example.invalid/path?#', ['x'], options), [
    'https://example.invalid/path?ref=x#',
  ]);
  assert.deepEqual(planQueryBatches('https://example.invalid/path?k=a%20b&k=%2b&empty', ['x'], options), [
    'https://example.invalid/path?k=a%20b&k=%2b&empty&ref=x',
  ]);
});

test('reports the oversized value by index and bytes without exposing its contents', () => {
  const endpoint = 'https://example.invalid/';
  const text = '大きい在庫07';
  const requiredBytes = size(endpoint + '?id=' + encodeURIComponent(text));
  const options = { parameter: 'id', maxBytes: requiredBytes - 1, maxItems: 1 };
  assert.throws(() => planQueryBatches(endpoint, ['a', 'b', text], options), error => {
    assert.ok(error instanceof QueryValueTooLargeError);
    assert.equal(error.index, 2);
    assert.equal(error.requiredBytes, requiredBytes);
    assert.equal(error.maxBytes, options.maxBytes);
    assert.ok(!error.message.includes(text));
    return true;
  });
});

test('rejects bad limits and unsupported URLs before producing a plan', () => {
  const endpoint = 'https://example.invalid/';
  for (const value of [0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => planQueryBatches(endpoint, [], { parameter: 'id', maxBytes: value }), RangeError);
    assert.throws(() => planQueryBatches(endpoint, [], {
      parameter: 'id', maxBytes: 100, maxItems: value,
    }), RangeError);
  }
  assert.throws(() => planQueryBatches('mailto:someone@example.invalid', [], {
    parameter: 'id', maxBytes: 100,
  }), TypeError);
  assert.deepEqual(planQueryBatches(endpoint, [], { parameter: 'id', maxBytes: 1 }), []);
});
