// 飼養準備度評估：題目分支、計分、補救清單、未登入時的暫存
// 只給建議，不擋人：結果沒有任何「不能繼續」的欄位。

import { READINESS_QUESTIONS } from '../content.js';
import { saveMoodDay } from '../db-mood.js';

const UNDECIDED = '還沒決定';
const PENDING_KEY = 'pendingAssessment';

// 牠已經到家，就不會再問「還沒決定」（它排在最後，其他選項的 index 不變）
export function questionsFor(arrived) {
  if (!arrived) return READINESS_QUESTIONS;
  return READINESS_QUESTIONS.map((q) => (q.key === 'species'
    ? { ...q, opts: q.opts.filter(([label]) => label !== UNDECIDED) }
    : q));
}

// answers 是 { 題目 key: 選項 index }。跳過（沒作答）的題目不計分，但每題都列進補救清單。
// 高風險、或得分不到該題滿分六成的答案會進補救清單
export function scoreAssessment(answers) {
  let sum = 0;
  let max = 0;
  const fixes = [];
  const unanswered = [];
  for (const q of READINESS_QUESTIONS) {
    const best = Math.max(...q.opts.map((o) => o[1])); // species 全是 0，不影響分母
    const picked = q.opts[answers[q.key]];
    if (!picked) {
      unanswered.push({ key: q.key, text: `回答略過的題目：${q.q}`, risk: false });
      continue;
    }
    max += best;
    const [, points, flag, text] = picked;
    sum += points;
    const risk = flag === 'risk';
    if (risk || points < best * 0.6) fixes.push({ key: q.key, text: text ?? q.gap, risk });
  }
  // 順序：高風險、略過的題目、其他；同一組內維持題目順序
  return {
    percent: max ? Math.round((sum / max) * 100) : 0,
    fixes: [...fixes.filter((f) => f.risk), ...unanswered, ...fixes.filter((f) => !f.risk)],
    skipped: unanswered.length,
  };
}

// Safari 私密模式等情況下 localStorage 可能丟錯：改存在記憶體，評估照樣做得完
let fallback = null; // 寫不進 localStorage 時的暫存

export const pendingAssessment = {
  save(obj) {
    try {
      globalThis.localStorage.setItem(PENDING_KEY, JSON.stringify(obj));
      fallback = null;
    } catch {
      fallback = obj;
    }
  },
  load() {
    if (fallback) return fallback;
    try {
      const value = JSON.parse(globalThis.localStorage?.getItem(PENDING_KEY) ?? 'null');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  },
  clear() {
    fallback = null;
    try {
      globalThis.localStorage?.removeItem(PENDING_KEY);
    } catch { /* 清不掉就算了 */ }
  },
};

// 登入後把做完的評估存進帳號：準備度一筆、擔心程度記為第 0 天。
// 暫存格式：{ arrived, answers, worry, done, readinessSaved }。回傳有沒有存東西。
let carrying = null; // 啟動和登入事件可能同時呼叫

export function carryOver(db, today, saveDay = (fields) => saveMoodDay(fields, { today })) {
  carrying ??= carry(db, today, saveDay).finally(() => { carrying = null; });
  return carrying;
}

async function carry(db, today, saveDay) {
  const data = pendingAssessment.load();
  if (!data?.done) return false;
  const answers = data.answers ?? {};
  if (!data.readinessSaved) {
    await db.saveReadiness({ arrived: data.arrived, ...answers }, scoreAssessment(answers).percent);
    pendingAssessment.save({ ...data, readinessSaved: true });
  }
  // 問卷功能還沒開放時留著暫存，下次開啟再存第 0 天
  if (data.worry && await saveDay({ day: 0, mood: data.worry }) === false) return true;
  pendingAssessment.clear();
  return true;
}
