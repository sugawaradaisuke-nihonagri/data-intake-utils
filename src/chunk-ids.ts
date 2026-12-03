/** 1 つの値が URL に載る長さ（区切りのカンマ %2C と、記号を含むときの引用符 %22×2 のぶんを足す） */
export function encodedLength(v: unknown): number {
  return encodeURIComponent(String(v)).length + 9;
}

/** 配列を「size 件まで・URL の長さ budget まで」で分ける（純関数）。1 つで budget を超える値も 1 つの塊にする */
export function chunkIds<T>(
  ids: readonly T[],
  size: number,
  budget: number,
): T[][] {
  if (size <= 0) throw new Error("size は 1 以上");
  const out: T[][] = [];
  let cur: T[] = [];
  let len = 0;
  for (const v of ids) {
    const l = encodedLength(v);
    if (cur.length && (cur.length >= size || len + l > budget)) {
      out.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(v);
    len += l;
  }
  if (cur.length) out.push(cur);
  return out;
}
