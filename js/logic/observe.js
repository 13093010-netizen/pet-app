// 回顧和紀錄的規則：和牠自己前幾天比、體重曲線、少中高換算、備註怎麼接。
// 「AI 觀察」目前完全用規則，不呼叫 AI。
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

// 最近兩次（今天、昨天；今天沒記就昨天、前天）都和更早之前的平均差很多才提
export function observations(logs, today) {
  const byDate = new Map(logs.map((l) => [l.log_date, l]));
  return ['water', 'food', 'urine'].flatMap((key) => {
    const { amount, level, says, tip } = FIELDS[key];
    for (const [column, isLevel] of [[amount, false], [level, true]]) {
      const value = (date) => byDate.get(date)?.[column];
      const last = has(value(today)) ? today : addDays(today, -1);
      const prev = addDays(last, -1);
      if (!has(value(last)) || !has(value(prev))) continue;
      const usual = baseline(logs, column, prev);
      if (usual === null) continue;
      const two = [Number(value(last)), Number(value(prev))];
      const less = isLevel ? usual >= 1 && two.every((v) => v === 0) : two.every((v) => v < usual * 0.7);
      const more = isLevel ? usual <= 1 && two.every((v) => v === 2) : usual > 0 && two.every((v) => v > usual * 1.6);
      if (less) return [{ field: amount, text: `這兩天${says}比平常少，${tip}` }];
      if (more) return [{ field: amount, text: `這兩天${says}比平常多，再記幾天，看診時給醫生參考。` }];
    }
    return [];
  });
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
