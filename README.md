# データ取込の TypeScript ユーティリティ

CSVを読み取り、日本語を含む値を、リクエストに収まる単位へ分ける小さな部品集です。コード例とテストは架空のデータで実行できます。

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

Node.js 24以降で `node --test test/*.mjs` を実行できます。CSVの引用符・改行、件数と長さの境界、日付をまたぐcron式、Promiseの失敗をテストします。
