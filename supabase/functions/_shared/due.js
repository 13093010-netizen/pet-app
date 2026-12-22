// 推播的到期判斷（純函式，Node 和 Deno 都能用）。時間一律用台灣時間

export function taipeiNow(date = new Date()) {
  const iso = new Date(date.getTime() + 8 * 3600000).toISOString();
  return { today: iso.slice(0, 10), minutes: Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) };
}

// 和 js/rules.js 的 dueToday 相同（tests/due.test.js 會比對）
export function dueToday(r, today) {
  if (!r.enabled) return false;
  if (r.freq === 'once' && r.last_done && r.last_done !== today) return false;
  if (r.freq === 'weekdays') {
    const dow = new Date(today + 'T00:00:00Z').getUTCDay();
    if (dow === 0 || dow === 6) return false;
  }
  return r.next_date <= today || r.last_done === today;
}

// 現在要推播的話，回傳它是哪一天的提醒；不用推播回 null
export function pushDate(r, { today, minutes }, windowMin = 10) {
  if (!r.remind_time || r.alarm === false) return null;
  const [h, m] = r.remind_time.split(':').map(Number);
  let late = minutes - (h * 60 + m);
  let day = today;
  if (late < 0) { // 可能是昨天深夜的提醒
    late += 1440;
    day = new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
  }
  if (late >= windowMin || !dueToday(r, day) || r.last_done === day) return null;
  return day;
}
