// 結果卡的內容與「跟醫生說的重點」。不做任何 I/O。
import { mergeLevel } from './levels.js';
import { fmtDate } from '../util.js';

export const HOSPITAL_URL = 'https://www.google.com/maps/search/24小時動物醫院';

export const LIGHTS = {
  green: { word: '綠燈', title: '目前的狀況可以先觀察' },
  yellow: { word: '黃燈', title: '今天聯絡醫院' },
  red: { word: '紅燈', title: '立刻就醫' },
};

const AI_NOTE = '本次僅依規則判斷';
const QUOTA_NOTE = '今天的 AI 次數已用完，本次僅依規則判斷';

const LEVEL_TODO = {
  green: ['留意吃喝、上廁所和精神，有變化就再回來問'],
  yellow: ['打電話給動物醫院，說明狀況並約今天看診'],
  red: ['馬上打給動物醫院，晚上就找 24 小時急診', '路上注意保暖，不要餵東西或藥物'],
};

const DEFAULT_SEE_VET = ['超過 24 小時完全不吃', '一直吐、呼吸急促或一直躺著不動'];

// ai：AI 結果、{ quotaExceeded: true } 或 null。
// 燈號比最後結果低的那一邊，原因和建議不顯示，避免紅燈卡上寫著「先觀察」
export function buildCard({ ruleLevel, ai, reasons = [], todo = [], seeVetIf = [] }) {
  const answer = ai && !ai.quotaExceeded ? ai : null;
  const level = mergeLevel(ruleLevel, answer?.level);
  const useRule = (ruleLevel ?? 'yellow') === level;
  const useAi = answer?.level === level;
  const uniq = (list) => [...new Set(list)];
  const conditions = uniq([...seeVetIf, ...(answer?.seeVetIf ?? [])]);
  const ruleTodo = level === 'red' ? todo.filter((t) => !t.startsWith('明天再記')) : todo;
  return {
    level,
    title: LIGHTS[level].title,
    reasons: uniq([...(useRule ? reasons : []), ...(useAi ? answer.reasons : [])]),
    todo: uniq([...LEVEL_TODO[level], ...(useRule ? ruleTodo : []), ...(useAi ? answer.todo : [])]),
    seeVetIf: conditions.length ? conditions : DEFAULT_SEE_VET,
    source: answer ? 'ai' : 'rules',
    aiNote: answer ? null : ai?.quotaExceeded ? QUOTA_NOTE : AI_NOTE,
  };
}

const FIELDS = [['food_g', '吃', ' g'], ['water_ml', '喝水', ' ml'], ['urine_count', '小便', ' 次'], ['note', '備註', '']];

export function doctorSummary({ pet, card, description, answers = [], logs = [] }) {
  const lines = [];
  if (pet) {
    lines.push([pet.name, pet.species === 'dog' ? '狗' : '貓', pet.weight_kg ? `${pet.weight_kg} 公斤` : ''].filter(Boolean).join('，'));
  }
  if (description) lines.push(`狀況：${description}`);
  for (const { q, a } of answers) lines.push(`${q}${a}`);
  lines.push(`App 提醒：${LIGHTS[card.level].word}（${card.title}）`);
  for (const r of card.reasons) lines.push(`・${r}`);
  const days = [...logs].sort((a, b) => a.log_date.localeCompare(b.log_date)).map((log) => {
    const parts = FIELDS.filter(([key]) => log[key] !== null && log[key] !== undefined && log[key] !== '')
      .map(([key, label, unit]) => `${label} ${log[key]}${unit}`);
    return parts.length ? `${fmtDate(log.log_date, false)} ${parts.join('，')}` : '';
  }).filter(Boolean);
  if (days.length) lines.push('最近的紀錄：', ...days);
  return lines.join('\n');
}
