//   対応する形: 分は数字 1 つ、時は * / 数字 / カンマ区切り、日は *、月は * か a-b、曜日は * / 数字 / カンマ区切り。
//   それ以外は UTC のまま出す（読めない形を勝手に訳さない）。

const DOW = ["日", "月", "火", "水", "木", "金", "土"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export interface CronJa {
  /** 日本時間の言い方（例: 毎日 00:00・毎週 月・木 11:00） */
  jst: string;
  /** 元の書き方（UTC） */
  utc: string;
  /** 訳せたか */
  parsed: boolean;
}

export function cronToJa(schedule: string): CronJa {
  const f = schedule.trim().split(/\s+/);
  if (f.length !== 5)
    return { jst: `${schedule}（UTC）`, utc: schedule, parsed: false };
  const [mm, hh, dom, mon, dow] = f;
  if (!/^\d{1,2}$/.test(mm) || dom !== "*")
    return { jst: `${schedule}（UTC）`, utc: schedule, parsed: false };
  const minute = Number(mm);

  let hours: number[] | null;
  if (hh === "*") hours = null;
  else if (/^\d{1,2}(,\d{1,2})*$/.test(hh)) hours = hh.split(",").map(Number);
  else return { jst: `${schedule}（UTC）`, utc: schedule, parsed: false };

  // 月
  let monthText = "";
  if (mon !== "*") {
    const r = /^(\d{1,2})-(\d{1,2})$/.exec(mon);
    if (r) monthText = `${Number(r[1])}〜${Number(r[2])} 月の`;
    else if (/^\d{1,2}(,\d{1,2})*$/.test(mon))
      monthText = `${mon.split(",").map(Number).join("・")} 月の`;
    else return { jst: `${schedule}（UTC）`, utc: schedule, parsed: false };
  }

  // 時刻（UTC → JST）。日付をまたいだ時は曜日を 1 つ進める
  let dayShift = 0;
  let timeText: string;
  if (hours === null) timeText = `毎時 ${minute} 分`;
  else {
    const jst = hours.map((h) => h + 9);
    const shifts = new Set(jst.map((h) => (h >= 24 ? 1 : 0)));
    dayShift = shifts.size === 1 ? [...shifts][0] : 0; // 時刻によってまたぐ・またがないが混ざるときは曜日をずらさない
    timeText = jst.map((h) => `${pad(h % 24)}:${pad(minute)}`).join("・");
  }

  // 曜日
  let dayText: string;
  if (dow === "*") dayText = "毎日";
  else if (/^\d(,\d)*$/.test(dow)) {
    const days = dow.split(",").map((d) => (Number(d) + dayShift) % 7);
    dayText = `毎週 ${days.map((d) => DOW[d]).join("・")}`;
  } else return { jst: `${schedule}（UTC）`, utc: schedule, parsed: false };

  return {
    jst: `${monthText}${dayText} ${timeText}`,
    utc: schedule,
    parsed: true,
  };
}
