// 提醒的分類、表單檢查、完成後排下一次。欄位和 reminders 資料表一致
import { nextDate } from '../rules.js';

const KIND_LABEL = { feed: '餵食', litter: '鏟砂', walk: '散步', vaccine: '疫苗', deworm: '心絲蟲・驅蟲', med: '吃藥', other: '其他' };
const DEFAULTS = {
  feed: { title: '餵食', freq: 'daily', remind_time: '08:00' },
  litter: { title: '清貓砂', freq: 'daily', remind_time: '21:00' },
  walk: { title: '散步', freq: 'daily', remind_time: '18:30' },
  vaccine: { title: '打疫苗', freq: 'yearly', remind_time: '10:00' },
  deworm: { title: '心絲蟲預防藥', freq: 'monthly', remind_time: '10:00' },
  med: { title: '吃藥', freq: 'daily', remind_time: '09:00' },
};
export const FREQS = [['daily', '每天'], ['weekdays', '平日'], ['weekly', '每週'], ['monthly', '每月'], ['yearly', '每年'], ['once', '一次']];

const care = (species) => (species === 'dog' ? 'walk' : 'litter');

// 畫面上的四類；舊資料對不到的放「其他」，有資料才出現
export function groupReminders(rows, species) {
  const groups = [
    { key: 'feed', label: '餵食', add: 'feed', kinds: ['feed'] },
    { key: 'care', label: KIND_LABEL[care(species)], add: care(species), kinds: ['litter', 'walk'] },
    { key: 'health', label: '疫苗與心絲蟲', add: 'vaccine', kinds: ['vaccine', 'deworm'] },
    { key: 'med', label: '吃藥', add: 'med', kinds: ['med'] },
  ].map(({ kinds, ...g }) => ({ ...g, rows: rows.filter((r) => kinds.includes(r.kind)) }));
  const known = new Set(groups.flatMap((g) => g.rows));
  const other = rows.filter((r) => !known.has(r));
  return other.length ? [...groups, { key: 'other', label: '其他', add: null, rows: other }] : groups;
}

export function kindChoices(species, current) {
  const kinds = ['feed', care(species), 'vaccine', 'deworm', 'med'];
  if (current && KIND_LABEL[current] && !kinds.includes(current)) kinds.push(current);
  return kinds.map((k) => [k, KIND_LABEL[k]]);
}

export function newReminder(kind, today) {
  const k = DEFAULTS[kind] ? kind : 'feed';
  return { kind: k, ...DEFAULTS[k], next_date: today, amount_g: null, look: null, alarm: true };
}

// values 是表單上的字串。before 是正在編輯的那一筆
export function buildReminder(v, before) {
  const title = String(v.title ?? '').trim();
  const look = String(v.look ?? '').trim();
  const amount = v.kind === 'feed' && String(v.amount_g ?? '') !== '' ? Number(v.amount_g) : null;
  if (!title) return { error: '請寫提醒的名稱' };
  if (title.length > 40 || look.length > 40) return { error: '名稱和備註最多 40 個字' };
  if (!FREQS.some(([f]) => f === v.freq)) return { error: '請選多久提醒一次' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.next_date ?? '')) return { error: '請選日期' };
  if (amount !== null && !(Number.isInteger(amount) && amount >= 0 && amount <= 5000)) return { error: '份量請填 0 到 5000 的整數' };
  const row = {
    kind: v.kind, title, freq: v.freq, next_date: v.next_date, remind_time: v.remind_time || null,
    amount_g: amount, look: look || null, alarm: Boolean(v.alarm),
  };
  // 一次性提醒做完就停了，改到別天要能再提醒
  if (before?.freq === 'once' && before.last_done && before.next_date !== row.next_date) row.last_done = null;
  return { row };
}

export function completePatch(r, today) {
  return { id: r.id, last_done: today, next_date: nextDate(r, today) ?? r.next_date };
}
