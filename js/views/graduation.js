// 畢業回顧：紀錄摘要、擔心程度變化、新手畢業證書
import { shell, petAvatar, toast, go } from '../ui.js';
import { WORRY_QUESTION } from '../content.js';
import { journeyDay, worryChange, localDone, JOURNEY_DAYS } from '../logic/journey.js';
import { S } from '../state.js';
import { errText } from '../errors.js';
import { esc, todayISO, addDays, store } from '../util.js';
import { saveMoodDay } from '../db-mood.js';

// localStorage 不能寫時，至少這次開啟期間不會一直跳回來
const seen = new Set();
export const graduationSeen = (petId) => seen.has(petId) || store(`graduationSeen:${petId}`) === '1';
function markSeen(petId) {
  seen.add(petId);
  store(`graduationSeen:${petId}`, '1');
}

const slash = (iso) => iso.replace(/-/g, '/');

function worryBlock({ first, latest, hasFinal }, graduated, consented) {
  const { q, min, max } = WORRY_QUESTION;
  const pills = Array.from({ length: max - min + 1 }, (_, i) => min + i)
    .map((n) => `<button type="button" class="chip" data-worry="${n}" aria-pressed="false">${n}</button>`).join('');
  const text = first !== null && latest !== null ? `到家時 ${first} 分，現在 ${latest} 分`
    : first !== null ? `到家時 ${first} 分` : latest !== null ? `現在 ${latest} 分` : '還沒有紀錄';
  return `<section class="card">
    <h2 class="card-title">擔心程度的變化</h2>
    <p>${text}</p>
    <p class="hint">1 不擔心，5 非常擔心</p>
    ${graduated && !hasFinal && consented === true ? `<p>第 ${JOURNEY_DAYS} 天了，${q}</p><div class="chips">${pills}</div>` : ''}
    ${graduated && !hasFinal && consented === null ? '<a class="card__link" href="#/survey">回答畢業問卷</a>' : ''}
  </section>`;
}

export function graduationHtml({ pet, graduated, summary, worry, consented = true }) {
  const from = pet.adopted_on;
  return shell(`<div class="grad">
    <h1 class="page-title">${graduated ? '畢業回顧' : `看看第 ${JOURNEY_DAYS} 天（示意）`}</h1>
    <section class="certificate">
      ${petAvatar(pet, 96)}
      <h2>新手畢業證書</h2>
      <p>你陪${esc(pet.name)}走完了最需要幫忙的 ${JOURNEY_DAYS} 天。</p>
      ${from ? `<p class="hint">${slash(from)} － ${slash(addDays(from, JOURNEY_DAYS - 1))}</p>` : ''}
    </section>
    <section class="card">
      <h2 class="card-title">紀錄摘要</h2>
      <dl class="summary-list">
        <div><dt>完成的任務</dt><dd>${summary.tasks}</dd></div>
        <div><dt>有紀錄的天數</dt><dd>${summary.logs}</dd></div>
        <div><dt>健康狀況判斷</dt><dd>${summary.checks}</dd></div>
      </dl>
    </section>
    ${worryBlock(worry, graduated, consented)}
    <button type="button" class="btn btn--primary" id="grad-done">${graduated ? '開始日常模式' : '回到主頁'}</button>
  </div>`, 'home');
}

async function soft(load) {
  try {
    return await load();
  } catch (err) {
    console.error(err);
    return [];
  }
}

export async function view() {
  const { pet } = S;
  if (!pet) return shell('', 'home');
  const db = await import('../db.js');
  // 讀不到同意紀錄就當作沒同意，不收分數
  const consented = await db.getConsent('mood').catch(() => false);
  const [done, logs, checks, moods] = await Promise.all([
    soft(() => db.listTasksDone(pet.id)),
    soft(() => db.listLogs(pet.id)),
    soft(() => db.listChecks(pet.id, 1000)),
    soft(() => db.listMoods()),
  ]);
  const tasks = new Set(done.map((r) => `${r.day}:${r.idx}`));
  for (let day = 1; day <= JOURNEY_DAYS; day++) localDone(store, pet.id, day).forEach((i) => tasks.add(`${day}:${i}`));
  return graduationHtml({
    pet,
    graduated: journeyDay(pet.adopted_on, todayISO()).graduated,
    summary: { tasks: tasks.size, logs: logs.length, checks: checks.length },
    worry: worryChange(moods),
    consented,
  });
}

export function bind(root) {
  const { pet } = S;
  if (!pet) return location.replace('#/home');

  root.querySelectorAll('[data-worry]').forEach((button, _, all) => button.addEventListener('click', async () => {
    all.forEach((b) => (b.disabled = true));
    try {
      if (await saveMoodDay({ day: JOURNEY_DAYS, mood: Number(button.dataset.worry) })) {
        all.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        toast('記下來了');
      } else all.forEach((b) => (b.disabled = false));
    } catch (err) {
      console.error(err);
      toast(errText(err), true);
      all.forEach((b) => (b.disabled = false));
    }
  }));

  root.querySelector('#grad-done').addEventListener('click', () => {
    if (journeyDay(pet.adopted_on, todayISO()).graduated) markSeen(pet.id);
    go('#/home');
  });
}
