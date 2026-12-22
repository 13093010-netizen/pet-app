// 30 天陪伴期：天數、每日任務、完成任務、畢業回顧的計算
import { DAILY_TASKS } from '../content.js';
import { daysBetween } from '../util.js';

export const JOURNEY_DAYS = 30;
export const POINTS_PER_TASK = 10; // 和 award_task_points() 一致

export function journeyDay(adoptedOn, today) {
  // 沒填或在未來都算第 1 天
  const day = adoptedOn ? Math.max(1, daysBetween(adoptedOn, today) + 1) : 1;
  const graduated = day > JOURNEY_DAYS;
  return { day, graduated, label: graduated ? '日常模式' : `DAY ${day}/${JOURNEY_DAYS}` };
}

export function tasksFor(species, day) {
  return DAILY_TASKS[species === 'dog' ? 'dog' : 'cat'][day - 1] ?? [];
}

const THEMES = ['適應新家', '建立習慣', '觀察日常', '穩定相處', '準備畢業'];

export function weekLabel(day) {
  const week = Math.ceil(day / 7);
  return `第 ${week} 週・${THEMES[week - 1]}`;
}

// 轉盤上的七個數字，今天在正中間；超出 1–30 的位置留白
export function dialDays(day) {
  return [-3, -2, -1, 0, 1, 2, 3].map((n) => (day + n >= 1 && day + n <= JOURNEY_DAYS ? day + n : null));
}

// ---------- 完成任務 ----------
// store 是 util.store。資料庫還沒有點數函式時，完成紀錄只留在這支手機
const doneKey = (petId, day) => `tasksDone:${petId}:${day}`;
const NO_FUNCTION = new Set(['PGRST202', '42883']);

export function localDone(store, petId, day) {
  try {
    const value = JSON.parse(store(doneKey(petId, day)) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export async function completeTask(db, store, petId, day, idx) {
  let added = 0;
  let pending = false;
  try {
    added = await db.markTaskDone(petId, day, idx);
  } catch (err) {
    if (!NO_FUNCTION.has(err?.code)) throw err;
    pending = true;
  }
  const done = localDone(store, petId, day);
  if (!done.includes(idx)) store(doneKey(petId, day), JSON.stringify([...done, idx]));
  return { added, pending };
}

export const pointsSum = (rows) => rows.reduce((sum, r) => sum + r.delta, 0);

// 飼主等級：累積得到的點數每 100 點升一級（花掉的不扣）
export function ownerLevel(earned) {
  const into = earned % 100;
  return { level: 1 + Math.floor(earned / 100), toNext: 100 - into, percent: into };
}

// 只比較有天數（0、7、14、21、30）的擔心程度；舊版心情紀錄沒有 day，分數方向也相反
export function worryChange(rows) {
  const scored = rows.filter((r) => r.day !== null && r.day !== undefined).sort((a, b) => a.day - b.day);
  const first = scored.find((r) => r.day === 0)?.mood ?? null;
  const later = scored.filter((r) => r.day > 0);
  return { first, latest: later.at(-1)?.mood ?? null, hasFinal: later.some((r) => r.day === JOURNEY_DAYS) };
}
