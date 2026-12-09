import { selectColumns } from '../src/select-columns.ts';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)
  ? true
  : false;
type Expect<Passes extends true> = Passes;

function testProjection(
  rows: string[][],
  header: string[],
  requested: string[],
  dynamicName: 'id' | 'color',
  patternedName: `field_${string}`,
  raggedRow: readonly ['1'] | readonly ['1', 'blue'],
) {
  const fixed = selectColumns(['id', 'color'], [['1', 'blue'], ['2', 'green']], ['color', 'id', 'color']);
  type Fixed = Expect<Equal<typeof fixed, [['blue', '1', 'blue'], ['green', '2', 'green']]>>;

  const empty = selectColumns(['id'], [['1'], ['2']], []);
  type Empty = Expect<Equal<typeof empty, [[], []]>>;

  const fieldOrder = selectColumns(['id', 'color'], rows, ['color', 'id']);
  type FieldOrder = Expect<Equal<typeof fieldOrder, [string, string][]>>;

  const dynamic = selectColumns(header, rows, requested);
  type Dynamic = Expect<Equal<typeof dynamic, string[][]>>;

  const dynamicSelection = selectColumns(['id', 'color'], [['1', 'blue']], [dynamicName]);
  type DynamicSelection = Expect<Equal<typeof dynamicSelection, string[][]>>;

  const pattern = selectColumns([patternedName, 'id'], [['value', '1']], ['id']);
  type Pattern = Expect<Equal<typeof pattern, string[][]>>;

  const maybeAbsent = selectColumns(['id', 'color'], [raggedRow], ['color']);
  type MaybeAbsent = Expect<Equal<typeof maybeAbsent, [[string]]>>;
}
