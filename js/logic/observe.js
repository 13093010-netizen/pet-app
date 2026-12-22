// 回顧和紀錄的規則：和牠自己前幾天比、體重曲線、少中高換算、備註怎麼接。
// 觀察提醒完全用規則，不呼叫 AI，所以畫面上不能叫「AI 觀察」。
import { baseline } from '../rules.js';
import { LIGHTS } from './result.js';
import { addDays } from '../util.js';

export const NOTE_MAX = 500; // daily_logs.note 的資料庫上限

export const FIELDS = {
  food: { label: '食量', level: 'food', amount: 'food_g', says: '吃飯', units: { g: 1, kg: 1000 }, max: 5000, tip: '看看飼料和飯碗的位置。' },
  water: { label: '飲水', level: 'water', amount: 'water_ml', says: '喝水', units: { ml: 1, L: 1000 }, max: 10000, tip: '可以多放一個水碗。' },
  urine: { label: '小便', level: 'urine', amount: 'urine_count', says: '小便', units: { '次': 1 }, max: 50, tip: '記得看看顏色和上廁所的樣子。' },
  weight: { label: '體重', units: { kg: 1, g: 0.001 }, min: 0.1, max: 99 },
};

export const LEVELS = [['low', '少', 0.6], ['mid', '中', 1], ['high', '高', 1.4]];

const has = (v) => v !== null && v !== undefined && v !== '';

const KEYS = ['water', 'food', 'urine'];

// 某天某一項記了什麼。有數字看數字，只點了少中高就是另一種，兩種不能互比
function entry(logs, key, date) {
  const { amount, level } = FIELDS[key];
  const log = logs.find((l) => l.log_date === date);
  if (has(log?.[amount])) return { v: Number(log[amount]) };
  return has(log?.[level]) ? { v: log[level], isLevel: true } : null;
}

// 少中高的「平常」：前 7 天只點少中高的紀錄裡最常出現的一級。不到 3 天或同票就沒有
function usualLevel(logs, key, before) {
  const counts = [0, 0, 0];
  for (let i = 1; i <= 7; i++) {
    const e = entry(logs, key, addDays(before, -i));
    if (e?.isLevel) counts[e.v] += 1;
  }
  const top = Math.max(...counts);
  const days = counts.reduce((a, b) => a + b);
  return days >= 3 && counts.filter((n) => n === top).length === 1 ? counts.indexOf(top) : null;
}

// 和 before 之前的平常比：-1 變少、1 變多、0 差不多、null 比不出來
function compare(logs, key, e, before) {
  const usual = e.isLevel ? usualLevel(logs, key, before) : baseline(logs, FIELDS[key].amount, before);
  if (usual === null) return null;
  if (e.isLevel) return Math.sign(e.v - usual);
  if (e.v < usual * 0.7) return -1;
  return usual > 0 && e.v > usual * 1.6 ? 1 : 0;
}

// 今天（今天沒記就昨天）是哪一天
const latest = (logs, key, today) => (entry(logs, key, today) ? today : addDays(today, -1));

// 最近兩次各自和更早之前的平常比。有一次比不出來就回傳 null
function twoDays(logs, key, today) {
  const last = latest(logs, key, today);
  const prev = addDays(last, -1);
  const results = [last, prev].map((date) => {
    const e = entry(logs, key, date);
    return e ? compare(logs, key, e, prev) : null;
  });
  if (results.includes(null)) return null;
  return { less: results.every((r) => r < 0), more: results.every((r) => r > 0), same: results.every((r) => r === 0) };
}

// 貓尿不出來很快會變危險，一次就要提醒
function catUrine(logs, today) {
  const log = logs.find((l) => l.log_date === today);
  // 只有明確記了 0 次才算沒尿；「少」是尿得少，不是沒有
  if (has(log?.urine_count) && Number(log.urine_count) === 0) {
    return { field: 'urine_count', level: 'red', emergency: 'cat_no_urine', text: '貓咪今天沒有尿尿，請立刻就醫' };
  }
  const dropped = () => {
    const counted = has(log?.urine_count) ? today : addDays(today, -1);
    const count = logs.find((l) => l.log_date === counted)?.urine_count;
    const usual = baseline(logs, 'urine_count', counted);
    if (has(count) && usual > 0 && Number(count) <= usual * 0.5) return true;
    const date = latest(logs, 'urine', today);
    const e = entry(logs, 'urine', date);
    // 只點少中高時，只有「少」算明顯變少；「高」降到「中」交給兩天的一般比較
    return Boolean(e?.isLevel) && e.v === 0 && compare(logs, 'urine', e, date) < 0;
  };
  return log?.urine === 0 || dropped()
    ? { field: 'urine_count', level: 'yellow', text: '尿量明顯變少，今天聯絡醫院' } : null;
}

// 回傳全部的觀察，紅、黃排前面。目前都是規則算的，沒有呼叫 AI
export function observations(logs, today, species) {
  const urgent = species === 'cat' ? catUrine(logs, today) : null;
  const rest = KEYS.flatMap((key) => {
    const { amount, says, tip } = FIELDS[key];
    const result = twoDays(logs, key, today);
    if (result?.less && !(key === 'urine' && urgent)) return [{ field: amount, text: `這兩天${says}比平常少，${tip}` }];
    if (result?.more) return [{ field: amount, text: `這兩天${says}比平常多，再記幾天，看診時給醫生參考。` }];
    return [];
  });
  return urgent ? [urgent, ...rest] : rest;
}

// 可以說「沒有明顯變化」的項目。兩次都真的比過且差不多才算；最近有一次差很多就回傳空的
export function steadyFields(logs, today) {
  const odd = KEYS.some((key) => {
    const date = latest(logs, key, today);
    const e = entry(logs, key, date);
    return Boolean(e && compare(logs, key, e, date));
  });
  return odd ? [] : KEYS.filter((key) => twoDays(logs, key, today)?.same).map((key) => FIELDS[key].says);
}

// 體重沒有自己的欄位，寫在當天備註的「體重 x kg」那一行
const WEIGHT_LINE = /^體重 (\d+(?:\.\d+)?) kg$/m;

export function weightSeries(logs) {
  return logs
    .map((l) => ({ date: l.log_date, kg: Number(l.note?.match(WEIGHT_LINE)?.[1]) }))
    .filter((p) => p.kg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// 少中高換成大約的量。沒有平常值就不猜
export function levelAmount(field, level, baselineValue) {
  const ratio = LEVELS.find(([key]) => key === level)?.[2];
  if (!ratio || !FIELDS[field]?.amount || !has(baselineValue)) return null;
  return Math.round(Number(baselineValue) * ratio);
}

const LEVEL_WORDS = ['偏少', '正常', '偏多'];

// 這天某一項記了什麼：有數字用數字，沒有就用少中高；沒記回傳 null
export function valueText(log, key) {
  const { level, amount } = FIELDS[key];
  const unit = Object.keys(FIELDS[key].units)[0];
  if (has(log?.[amount])) return `${log[amount]} ${unit}`;
  return has(log?.[level]) ? LEVEL_WORDS[log[level]] : null;
}

// 輸入框的字 → 存進資料庫的數字；沒填回傳 null，超出範圍丟 RangeError
export function parseAmount(field, text, unit) {
  const raw = String(text ?? '').trim();
  if (!raw) return null;
  const { units, min = 0, max } = FIELDS[field];
  const n = Number(raw) * units[unit];
  const value = field === 'weight' ? Math.round(n * 100) / 100 : Math.round(n);
  if (!Number.isFinite(value) || n < 0 || value < min || value > max) throw new RangeError('amount');
  return value;
}

export function buildPatch(field, level, amount) {
  const f = FIELDS[field];
  const at = LEVELS.findIndex(([key]) => key === level);
  return { [f.level]: at < 0 ? null : at, [f.amount]: amount };
}

export function noteWithWeight(note, kg) {
  const line = `體重 ${kg} kg`;
  const text = !note ? line : WEIGHT_LINE.test(note) ? note.replace(WEIGHT_LINE, line) : `${note}\n${line}`;
  if (text.length > NOTE_MAX) throw new RangeError('note');
  return text;
}

// 使用者原本寫的字一個都不刪；放不下就只截掉新的這行
export function noteWithCheck(note, card) {
  const why = card.reasons.length ? `（${card.reasons.join('、')}）` : '';
  const line = `建議：${LIGHTS[card.level].word}・${card.title}${why}`;
  if (note?.includes(line)) return note;
  const head = note ? `${note}\n` : '';
  if (NOTE_MAX - head.length < 5) throw new RangeError('note');
  return (head + line).slice(0, NOTE_MAX);
}

export async function appendCheckToLog(db, petId, card, today) {
  const log = await db.getLog(petId, today);
  return db.saveLog({ pet_id: petId, log_date: today, note: noteWithCheck(log?.note, card) });
}
