// 飼養準備度評估：題目分支、計分、補救清單、未登入時的暫存
// 只給建議，不擋人：結果沒有任何「不能繼續」的欄位。

import { READINESS_QUESTIONS } from '../content.js';

const UNDECIDED = '還沒決定';
const PENDING_KEY = 'pendingAssessment';

// 牠已經到家，就不會再問「還沒決定」（它排在最後，其他選項的 index 不變）
export function questionsFor(arrived) {
  if (!arrived) return READINESS_QUESTIONS;
  return READINESS_QUESTIONS.map((q) => (q.key === 'species'
    ? { ...q, opts: q.opts.filter(([label]) => label !== UNDECIDED) }
    : q));
}

// answers 是 { 題目 key: 選項 index }。沒作答算 0 分。
// 高風險、或得分不到該題滿分六成的答案會進補救清單
export function scoreAssessment(answers) {
  let sum = 0;
  let max = 0;
  const fixes = [];
  for (const q of READINESS_QUESTIONS) {
    const best = Math.max(...q.opts.map((o) => o[1])); // species 全是 0，不影響分母
    max += best;
    const picked = q.opts[answers[q.key]];
    if (!picked) continue;
    const [, points, flag, text] = picked;
    sum += points;
    const risk = flag === 'risk';
    if (risk || points < best * 0.6) fixes.push({ key: q.key, text: text ?? q.gap, risk });
  }
  // sort 是穩定排序，同一組內維持題目順序
  fixes.sort((a, b) => Number(b.risk) - Number(a.risk));
  return { percent: Math.round((sum / max) * 100), fixes };
}

// Safari 私密模式等情況下 localStorage 可能丟錯，一律吞掉
export const pendingAssessment = {
  save(obj) {
    try {
      globalThis.localStorage?.setItem(PENDING_KEY, JSON.stringify(obj));
    } catch { /* 存不了就算了，畫面上的結果照常顯示 */ }
  },
  load() {
    try {
      const value = JSON.parse(globalThis.localStorage?.getItem(PENDING_KEY) ?? 'null');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  },
  clear() {
    try {
      globalThis.localStorage?.removeItem(PENDING_KEY);
    } catch { /* 同上 */ }
  },
};
