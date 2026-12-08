# データ取込の TypeScript ユーティリティ

CSVを読み取り、日本語を含む値を、リクエストに収まる単位へ分ける小さな部品集です。コード例とテストは架空のデータで実行できます。

## CSV取り込みの事前検証

`validateCsvImport` は、列ごとのルールに沿ってCSVを検証し、取り込める行と修正箇所を返します。たとえば備品台帳のデータに、同じ備品IDや無効な棚卸日が含まれていた場合を確認できます。

```ts
import { validateCsvImport } from './src/validate-csv-import.ts';

const csv = [
  'item_id,checked_on,unit_cost,note',
  'A-01,2024/2/29,12.50,blue tile',
  'A-02,2025/2/29,9.00,red tile',
  'A-03,2025/3/1,3.125,green tile',
  'A-03,2025/3/2,3.25,green tile',
].join('\n');

const { validRows, issues } = validateCsvImport(csv, {
  columns: [
    { name: 'item_id', kind: 'text' },
    { name: 'checked_on', kind: 'date' },
    { name: 'unit_cost', kind: 'decimal', scale: 2 },
    { name: 'note', kind: 'text', required: false },
  ],
  uniqueBy: 'item_id',
});

console.log(validRows[0]?.values);
// { item_id: 'A-01', checked_on: '2024-02-29', unit_cost: 1250n, note: 'blue tile' }
console.log(issues.map(({ row, code }) => [row, code]));
// [[3, 'invalid_date'], [4, 'invalid_decimal'], [4, 'duplicate_id'], [5, 'duplicate_id']]
```

- 見出しは完全一致で、列の順番は自由です。指定外の列を含められます。各データ行には見出しと同じ数のセルが必要です。
- セルの前後の空白は取り除きます。列は既定で必須です。`required: false` の列は、見出しがない場合やセルが空の場合に `null` になります。
- 日付は `YYYY-MM-DD` にそろえます。小数は指定桁の整数単位（`bigint`）で返ります。JSONで送る場合は文字列などに変換してください。
- `uniqueBy` は必須の文字列列を指定します。前後の空白を除いた文字列を大文字・小文字を区別して比較し、重複したIDを持つ行をすべて除外します。
- 行番号は見出しを1とするCSVレコード番号です。引用符内の改行は同じレコードに含まれます。診断には行番号、理由コード、必要に応じて設定した列名や列数が入り、CSVのセル値は入りません。引用符の構文エラーや必須見出しの不足がある場合、`validRows` は空になります。

TypeScriptでは、例のように列定義をそのまま渡すと、行が存在する場合に `values.item_id` は `string`、`values.unit_cost` は `bigint`、`values.note` は `string | null` と推論されます。変数に切り出す場合は `as const satisfies CsvImportSchema` で列名をリテラル型として保持できます。実行時に列を組み立てる場合はキーが不明なので、値は `string | bigint | null | undefined` になります。

## CSVを読み取って小分けにする

```ts
import { parseCsvLines } from './src/parse-records.ts';
import { chunkIds } from './src/chunk-ids.ts';

const [, ...rows] = parseCsvLines('label,note\n"青,空",sample\n森,sample');
const labels = rows.map(([label]) => label);
const batches = chunkIds(labels, 10, 40);
console.log(batches); // [['青,空'], ['森']]
```

`chunkIds` は件数とURLエンコード後の長さの目安を併用します。単独で上限を超える値は1件のグループとして返します。APIに渡す前に、その値をどう扱うかを呼び出し元で決められます。

同梱の `cronToJa` はUTCのcron式を日本語の日本時間表記に変換し、`startEarly` は早めに開始したPromiseの失敗を待機側へ伝えます。`compressImage` はブラウザで画像を縮小し、JPEGのBase64データを返します。

## 繰り返す文字列を含む表をJSONで送る

`packTextRows` は表の中で繰り返される文字列を辞書にまとめます。辞書を含むJSON全体のUTF-8バイト数が減る場合だけ辞書形式を返すので、小さな表や重複の少ない表にもそのまま使えます。`unpackTextRows` はどちらの形式も読み取り、空のセルや行ごとの列数を含めて復元します。

```ts
import { packTextRows, unpackTextRows } from './src/pack-text-rows.ts';

const rows = Array.from({ length: 100 }, (_, i) => [String(i), '明るい緑']);
const body = JSON.stringify(packTextRows(rows));
const restored = unpackTextRows(JSON.parse(body));
console.log(restored[0]); // ['0', '明るい緑']
```

架空の1,000行で計測すると、JSONは75,887バイトから19,008バイトになりました。`node --test test/pack-text-rows.test.mjs` で容量と復元結果を確認できます。数値はHTTP圧縮前のJSONサイズです。

## 動作確認

Node.js 24以降で次のコマンドを実行します。GitHub Actionsでも同じ型チェックとテストを実行します。

```sh
npx --yes --package=typescript@5.9.3 tsc --project tsconfig.json
node --test test/*.mjs
```
