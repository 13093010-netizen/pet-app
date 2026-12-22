// advice-screen（舊提醒帶有建議份量）
// 提醒設定：設計稿沒有這一頁，照個人設定和紀錄的樣式畫
import { shell, topbar, disclaimer, toast, toastAfterNav, go } from '../ui.js';
import { S, selectPet } from '../state.js';
import { dueToday } from '../rules.js';
import { groupReminders, kindChoices, newReminder, buildReminder, completePatch, FREQS } from '../logic/reminders.js';
import { errText } from '../errors.js';
import { esc, todayISO, fmtDate } from '../util.js';

const FREQ = Object.fromEntries(FREQS);
const BACK = '#/reminders';

function card(r, today) {
  const info = [FREQ[r.freq], r.remind_time?.slice(0, 5), `下次 ${fmtDate(r.next_date, false)}`, r.amount_g != null && `${r.amount_g} g`, r.look]
    .filter(Boolean).map(esc).join('・');
  const id = esc(r.id);
  const done = r.last_done === today;
  return `<li class="card remind${r.enabled ? '' : ' is-off'}">
    <b>${esc(r.title)}</b>
    <p class="hint">${info}${done ? '・今天完成了' : ''}</p>
    <div class="chips">
      <button type="button" class="chip" data-toggle="${id}" aria-pressed="${Boolean(r.enabled)}">${r.enabled ? '開啟中' : '已關閉'}</button>
      ${!done && dueToday(r, today) ? `<button type="button" class="chip" data-done="${id}">今天完成</button>` : ''}
      <a class="chip" href="#/reminders/edit/${id}">編輯</a>
      <button type="button" class="chip" data-delete="${id}">刪除</button>
    </div>
  </li>`;
}

export function listHtml({ pets, pet, reminders, today = todayISO() }) {
  const switcher = pets.length > 1
    ? `<div class="chips" role="group" aria-label="切換寵物">${pets.map((p) =>
      `<button type="button" class="chip" data-pet="${esc(p.id)}" aria-pressed="${p.id === pet.id}">${esc(p.name)}</button>`).join('')}</div>`
    : '';
  const body = reminders === null
    ? '<p class="hint" role="alert">暫時讀不到，資料不會不見，請稍後再試。</p>'
    : groupReminders(reminders, pet.species).map((g) => `<section class="remind__group">
      <div class="head-row"><h2 class="card-title">${g.label}</h2>${g.add ? `<a class="chip" href="#/reminders/new/${g.add}" aria-label="新增${g.label}提醒">＋新增</a>` : ''}</div>
      ${g.rows.length ? `<ul class="remind__list">${g.rows.map((r) => card(r, today)).join('')}</ul>` : '<p class="hint">還沒有提醒。</p>'}
    </section>`).join('');
  return shell(`${topbar('提醒設定', '#/home')}
    ${switcher}
    <button type="button" class="btn btn--primary" id="push">開啟手機通知</button>
    <p class="hint" id="push-note">沒開通知也沒關係，到期的提醒會顯示在主頁。</p>
    ${body}
    ${disclaimer()}`, 'home');
}

const choice = (attr, list, on) => `<div class="chips">${list.map(([value, label]) =>
  `<button type="button" class="chip" data-${attr}="${value}" aria-pressed="${value === on}">${label}</button>`).join('')}</div>`;

export function formHtml({ pet, reminder: r }) {
  const value = (v) => esc(v ?? '');
  return shell(`${topbar(r.id ? '編輯提醒' : '新增提醒', BACK)}
    <form class="remind__form" novalidate>
      <div class="field"><span>類型</span>${choice('kind', kindChoices(pet.species, r.kind), r.kind)}</div>
      <label class="field">名稱<input name="title" maxlength="40" value="${value(r.title)}"></label>
      <div class="field"><span>多久一次</span>${choice('freq', FREQS, r.freq)}</div>
      <label class="field">下次日期<input name="next_date" type="date" value="${value(r.next_date)}"></label>
      <label class="field">時間<input name="remind_time" type="time" value="${value(r.remind_time?.slice(0, 5))}"></label>
      <label class="field" data-only="feed"${r.kind === 'feed' ? '' : ' hidden'}>份量（g，可不填）<input name="amount_g" type="number" inputmode="numeric" min="0" max="5000" value="${value(r.amount_g)}"></label>
      <label class="field">備註（可不填）<input name="look" maxlength="40" value="${value(r.look)}"></label>
      <label class="remind__alarm"><input type="checkbox" name="alarm"${r.alarm === false ? '' : ' checked'}> 時間到了推播通知（要填時間）</label>
      <p class="form-error" role="alert"></p>
      <button type="submit" class="btn btn--primary">儲存</button>
    </form>
    ${disclaimer()}`, 'home');
}

let shown = []; // 畫面上的提醒
let editing; // 表單正在改的那一筆

export async function view(arg) {
  const { pet, pets } = S;
  if (!pet) return shell(`${topbar('提醒設定', '#/home')}<p class="hint">還沒有寵物檔案。</p><a class="btn btn--primary" href="#/pet/new">建立檔案</a>`, 'home');
  const [mode, value] = String(arg ?? '').split('/');
  let reminders = null;
  try {
    const db = await import('../db.js');
    reminders = await db.listReminders(pet.id);
  } catch (err) {
    console.error(err);
  }
  shown = reminders ?? [];
  editing = mode === 'new' ? newReminder(value, todayISO()) : mode === 'edit' ? shown.find((r) => r.id === value) : undefined;
  return editing ? formHtml({ pet, reminder: editing }) : listHtml({ pets, pet, reminders });
}

// 寫進資料庫，成功就回清單；失敗讓使用者再按一次
async function write(button, action, message) {
  button.disabled = true;
  try {
    await action(await import('../db.js'));
    toastAfterNav(message);
    go(BACK);
  } catch (err) {
    console.error(err);
    toast(errText(err), true);
    button.disabled = false;
  }
}

export function bind(root) {
  const form = root.querySelector('.remind__form');
  if (form) return bindForm(form);

  const find = (id) => shown.find((r) => r.id === id);
  const on = (attr, handler) => root.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener('click', () => handler(b, b.dataset[attr])));
  on('pet', (b, id) => { selectPet(id); go(BACK); });
  on('toggle', (b, id) => write(b, (db) => db.saveReminder({ id, enabled: !find(id).enabled }), find(id).enabled ? '提醒已關閉' : '提醒已開啟'));
  on('done', (b, id) => write(b, (db) => db.saveReminder(completePatch(find(id), todayISO())), '記下完成了'));
  on('delete', (b, id) => {
    if (confirm(`刪除「${find(id).title}」？刪掉後無法復原。`)) write(b, (db) => db.deleteReminder(id), '已刪除');
  });

  root.querySelector('#push')?.addEventListener('click', async (e) => {
    const button = e.currentTarget;
    button.disabled = true;
    const { subscribePush } = await import('../push.js');
    const ok = await subscribePush();
    root.querySelector('#push-note').textContent = ok
      ? '通知開好了，時間到會推播到這支手機。'
      : '目前還不能推播（功能準備中或沒有允許通知），到期的提醒會顯示在主頁。';
    button.disabled = ok;
  });
}

function bindForm(form) {
  const picked = { kind: editing.kind, freq: editing.freq };
  const press = (attr, value) => {
    picked[attr] = value;
    form.querySelectorAll(`[data-${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === value)));
  };
  // 新增時換類型：還沒改過的名稱、週期、時間跟著換成那一類的預設
  const followKind = (from, to) => {
    const [was, now] = [newReminder(from, ''), newReminder(to, '')];
    for (const name of ['title', 'remind_time']) {
      const input = form.elements.namedItem(name);
      if (input.value === was[name]) input.value = now[name];
    }
    if (picked.freq === was.freq) press('freq', now.freq);
  };
  for (const attr of ['kind', 'freq']) {
    form.querySelectorAll(`[data-${attr}]`).forEach((button) => button.addEventListener('click', () => {
      if (attr === 'kind' && !editing.id) followKind(picked.kind, button.dataset.kind);
      press(attr, button.dataset[attr]);
      form.querySelector('[data-only="feed"]').hidden = picked.kind !== 'feed';
    }));
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const field = (name) => form.elements.namedItem(name);
    const values = Object.fromEntries(['title', 'next_date', 'remind_time', 'amount_g', 'look'].map((n) => [n, field(n).value]));
    const { row, error } = buildReminder({ ...values, ...picked, alarm: field('alarm').checked }, editing);
    form.querySelector('.form-error').textContent = error ?? '';
    if (error) return;
    const target = editing.id ? { id: editing.id } : { pet_id: S.pet.id };
    write(form.querySelector('[type="submit"]'), (db) => db.saveReminder({ ...target, ...row }), '存好了');
  });
}
