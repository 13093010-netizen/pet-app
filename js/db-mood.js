// 有天數的心情／擔心程度（第 0、7、14、21、30 天）。每週每個測量日各一筆
import { toast } from './ui.js';
import { todayISO, weekStart } from './util.js';

// 資料庫還沒跑 004：沒有 day 欄位，或還是舊的「每週一筆」限制
const NOT_READY = new Set(['42P10', '23505', '42703', 'PGRST204']);

// 只送有給的欄位，同一天重填時不會把其他欄位清空。
// 回傳 true；資料庫還沒更新時不寫任何東西、提示並回傳 false
export async function saveMoodDay({ day, mood, concern, want_quit, knows_next }, { sb, today = todayISO(), notify = toast } = {}) {
  const client = sb ?? (await import('./db.js')).sb;
  const fields = Object.entries({ concern, want_quit, knows_next }).filter(([, v]) => v !== undefined);
  const row = { week_start: weekStart(today), day, mood, ...Object.fromEntries(fields) };
  const { error } = await client.from('mood_checkins').upsert(row, { onConflict: 'owner_id,week_start,day' });
  if (!error) return true;
  if (!NOT_READY.has(error.code)) throw error;
  notify('問卷功能準備中');
  return false;
}
