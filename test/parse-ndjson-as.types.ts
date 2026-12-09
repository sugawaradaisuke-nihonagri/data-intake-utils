import { parseNdjsonAs } from '../src/parse-ndjson-as.ts';

// Compile-only checks keep the decoder boundary unknown and expose its result type.
async function expectDecodedType(chunks: Uint8Array[]) {
  const values = parseNdjsonAs(chunks, async raw => {
    // @ts-expect-error The input must be narrowed before property access.
    const invalid = raw.id;
    if (typeof raw !== 'object' || raw === null || !('id' in raw) || typeof raw.id !== 'string') {
      throw new TypeError('expected a string id');
    }
    return { id: raw.id };
  });

  for await (const value of values) {
    const id: string = value.id;
    // @ts-expect-error A decoded string is never exposed as a number.
    const invalid: number = value.id;
  }
}
