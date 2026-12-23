// 主頁（主業.png）：相遇的第幾天、轉盤、快捷紀錄、今天的任務和提醒
import { shell, pointsBadge, petAvatar, toast, go } from '../ui.js';
import { S } from '../state.js';
import { journeyDay, weekLabel, dialDays, tasksFor, completeTask, localDone, POINTS_PER_TASK } from '../logic/journey.js';
import { surveyDue, surveyedDays } from '../logic/wellbeing.js';
import { loadEquipped } from '../logic/cosmetics.js';
import { stickerHtml } from '../cosmetic-art.js';
import { graduationSeen } from './graduation.js';
import { dueToday } from '../rules.js';
import { errText } from '../errors.js';
import { esc, todayISO, store } from '../util.js';

// 七個天數在轉盤上的位置（設計稿的座標，相對於卡片）
const DIAL_AT = [[51, 109], [85, 97], [121, 89], [153, 86], [186, 89], [220, 94], [258, 109]];

const SNOWMAN = `<g transform="translate(153 56)">
  <circle cy="5" r="7" style="fill:var(--white)"/><circle cy="-5" r="5" style="fill:var(--white)"/>
  <path d="M-6 3L-11 -1M6 3L11 -1" style="stroke:var(--brown)" stroke-width="1.2" stroke-linecap="round"/>
  <g style="fill:var(--ink)"><circle cx="-2" cy="-6" r="1"/><circle cx="2" cy="-6" r="1"/></g>
  <path d="M0 -4L4 -3L0 -2Z" style="fill:var(--orange)"/>
  <g style="fill:var(--level-red)"><circle cy="3" r="1.2"/><circle cy="7" r="1.2"/></g>
</g>`;

function dial({ day, graduated }, name) {
  const numbers = graduated ? '' : dialDays(day).map((n, i) => {
    if (n === null) return '';
    const [x, y] = DIAL_AT[i];
    const cls = i === 3 ? ' class="dial__now"' : i === 0 || i === 6 ? ' class="dial__far"' : '';
    return `<text x="${x}" y="${y}"${cls}>${n}</text>`;
  }).join('');
  return `<section class="dial">
    <b class="dial__day">${graduated ? '日常' : `DAY${day}`}</b>
    <p class="dial__line">${graduated ? `和${esc(name)}的每一天~` : `你跟${esc(name)}也越來越親近了~`}</p>
    <svg viewBox="0 0 306 143" aria-hidden="true">
      <ellipse class="dial__ring" cx="153" cy="150" rx="147" ry="82"/>
      <ellipse class="dial__core" cx="153" cy="150" rx="103" ry="39"/>
      ${graduated ? '' : '<circle class="dial__dot" cx="153" cy="86" r="14"/><path class="dial__dot" d="M153 104l4 6h-8z"/>'}
      ${SNOWMAN}${numbers}
    </svg>
  </section>`;
}

const taskRow = (title, idx, done) => `<li class="task">
  <button type="button" class="task__check" data-task="${idx}" aria-pressed="${done}" aria-label="完成：${esc(title)}"></button>
  <div class="task__card"><span>${esc(title)}</span><b class="task__ribbon">+${POINTS_PER_TASK}</b></div>
</li>`;

const reminderRow = (r, today) => `<li${r.last_done === today ? ' class="is-done"' : ''}>
  <span>${esc(r.title)}</span><time>${r.remind_time ? esc(r.remind_time.slice(0, 5)) : '今天'}</time>
</li>`;

export function homeHtml({ pet, journey, points, done = [], reminders = [], survey = null, cosmetics = {}, today = todayISO() }) {
  const { day, graduated, label } = journey;
  const tasks = graduated ? [] : tasksFor(pet.species, day);
  return shell(`<div class="home${cosmetics.theme ? ` home--${cosmetics.theme}` : ''}">
    <h1 class="sr-only">主頁</h1>
    <header class="home__head">
      <a href="#/start" aria-label="${esc(pet.name)}的相遇頁，可以換照片">${petAvatar(pet, 54, cosmetics.frame)}</a>
      <p class="home__title">${esc(pet.name)}${stickerHtml(cosmetics.sticker)}和相遇的<br><span class="home__day">${label}</span></p>
      ${pointsBadge(points)}
    </header>
    ${survey ? `<a class="home__survey" href="#/survey">第 ${survey} 天的小問卷，花你 30 秒</a>` : ''}
    <p class="home__week">${graduated ? '陪伴期畢業了' : weekLabel(day)}</p>
    ${dial(journey, pet.name)}
    <div class="home__quick">
      <a href="#/record/urine">小便</a><a href="#/record/food">食量</a><a href="#/record/water">飲水</a><a href="#/record/weight">體重</a>
    </div>
    <section class="home__panel">
      ${tasks.length ? `<h2>今天的任務</h2>
        <ul class="tasks">${tasks.map((t, i) => taskRow(t, i, done.includes(i))).join('')}</ul>`
    : `<h2>日常模式</h2><p class="home__note">陪伴期的任務都走完了，紀錄、回顧和求助照常可以用。</p>`}
      ${reminders.length ? `<h2>今天的提醒</h2><ul class="due">${reminders.map((r) => reminderRow(r, today)).join('')}</ul>` : ''}
      <a class="home__manage" href="#/reminders">管理提醒</a>
    </section>
  </div>`, 'home', { bleed: true });
}

// 資料庫還沒更新或網路不穩時，主頁照樣打得開
async function soft(load, fallback) {
  try {
    return await load();
  } catch (err) {
    console.error(err);
    return fallback;
  }
}

// 第 7 天前不用查資料庫；不同意的人不查也不問
async function dueSurvey(db, day) {
  if (!surveyDue(day, true, []) || await db.getConsent('mood') === false) return null;
  return surveyDue(day, true, surveyedDays(await db.listMoods()));
}

let current; // 畫面上這隻寵物和第幾天，給 bind 用

export async function view() {
  const { pet } = S;
  // 還沒有寵物：先留空，bind 會帶去建立檔案
  if (!pet) return shell('<h1 class="sr-only">主頁</h1>', 'home');

  const today = todayISO();
  const journey = journeyDay(pet.adopted_on, today);
  current = { pet, journey };
  if (journey.graduated && !graduationSeen(pet.id)) return shell('<h1 class="sr-only">主頁</h1>', 'home');

  const db = S.session ? await import('../db.js') : null;
  const [points, rows, reminders] = db ? await Promise.all([
    soft(db.pointsBalance, S.points),
    soft(() => db.listTasksDone(pet.id), []),
    soft(() => db.listReminders(pet.id), []),
  ]) : [S.points, [], []];
  S.points = points;
  const survey = db ? await soft(() => dueSurvey(db, journey.day), null) : null;
  const done = [...rows.filter((r) => r.day === journey.day).map((r) => r.idx), ...localDone(store, pet.id, journey.day)];
  return homeHtml({ pet, journey, points, done, reminders: reminders.filter((r) => dueToday(r, today)), survey, cosmetics: loadEquipped(store, S.session?.user?.id), today });
}

export function bind(root) {
  if (!S.pet) return location.replace('#/pet/new');
  const { pet, journey } = current;
  if (journey.graduated && !graduationSeen(pet.id)) return location.replace('#/graduation'); // replace：按返回不會又被帶回來

  root.querySelectorAll('[data-task]').forEach((button) => button.addEventListener('click', async () => {
    if (button.getAttribute('aria-pressed') === 'true' || button.disabled) return;
    button.disabled = true;
    try {
      const db = await import('../db.js');
      const { added, pending } = await completeTask(db, store, pet.id, journey.day, Number(button.dataset.task));
      button.setAttribute('aria-pressed', 'true');
      if (pending) toast('點數功能準備中');
      else if (added) {
        S.points += added;
        const badge = root.querySelector('.points');
        badge.setAttribute('aria-label', `目前點數 ${S.points}`);
        badge.querySelector('b').textContent = S.points;
        toast(`+${added}`);
      }
    } catch (err) {
      console.error(err);
      toast(errText(err), true);
    }
    button.disabled = false;
  }));
}
