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

Node.js 24以降で `node --test test/*.mjs` を実行できます。CSVの引用符・改行、件数と長さの境界、日付をまたぐcron式、Promiseの失敗をテストします。
