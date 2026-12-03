// lib/async/start-early.ts — 先に始めた読み出しの失敗を「誰も受けていない失敗」にしない
// ============================================
// 利用者の確認（auth）より前に始めた Promise は、確認が通らない道や、そのパネルを描かない道では誰にも await されないことがある。
// そのまま reject すると Node の unhandledRejection になる。
// ここでは始めた所で「何もしない catch」を 1 つ付けるだけ。返すのは元の Promise なので、await / use した側には失敗がそのまま見える
// （失敗を握りつぶさない。既定値に替えたいときは呼ぶ側で今までどおり try/catch する）。
// ============================================
export function startEarly<T>(promise: Promise<T>): Promise<T> {
  promise.catch(() => {});
  return promise;
}
