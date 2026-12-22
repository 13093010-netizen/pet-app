// advice-screen
// 檔案與紀錄：以前記過的東西，只讀不改
import { shell, topbar, disclaimer, go } from '../ui.js';
import { S, selectPet } from '../state.js';
import { valueText } from '../logic/observe.js';
import { LIGHTS } from '../logic/result.js';
import { esc, toISO } from '../util.js';

const DURATION = { today: '今天開始', '1-2d': '1–2 天', '2d+': '超過 2 天' };
const FREQ = { daily: '每天', weekdays: '平日', weekly: '每週', monthly: '每月', yearly: '每年', once: '一次' };
const CATEGORY = { medical: '醫療', food: '飼料', supplies: '用品', grooming: '美容', other: '其他' };
const STOOL = { formed: '成形', soft: '偏軟', diarrhea: '拉肚子', none: '沒有' };
const ENERGY = ['差', '普通', '好'];

const date = (iso) => String(iso ?? '').replaceAll('-', '/'); // 舊資料可能跨年，所以帶年份
const line = (parts) => parts.filter(Boolean).map(esc).join('・');

function logRow(l) {
  const eaten = [['food', '食量'], ['water', '飲水'], ['urine', '小便']]
    .map(([key, label]) => (valueText(l, key) === null ? '' : `${label} ${valueText(l, key)}`));
  const rest = [STOOL[l.stool] && `便便 ${STOOL[l.stool]}`, ENERGY[l.energy] && `精神 ${ENERGY[l.energy]}`, ...(l.signals ?? [])];
  return `<li><time>${date(l.log_date)}</time><p>${line([...eaten, ...rest])}</p>${l.note ? `<p class="records__note">${esc(l.note)}</p>` : ''}</li>`;
}

function checkRow(c) {
  const key = Object.keys(LIGHTS)[c.level] ?? 'yellow';
  return `<li><time>${date(toISO(new Date(c.created_at)))}</time>
    <p><span class="light light--${key}">${LIGHTS[key].word}</span> ${LIGHTS[key].title}</p>
    <p>${line([...(c.symptoms ?? []), DURATION[c.duration]])}</p></li>`;
}

const reminderRow = (r) => `<li><p><b>${esc(r.title)}</b></p>
  <p>${line([FREQ[r.freq], r.remind_time?.slice(0, 5), r.next_date && `下次 ${date(r.next_date)}`, r.last_done && `上次完成 ${date(r.last_done)}`, r.enabled === false && '已停用'])}</p></li>`;

const expenseRow = (e) => `<li><time>${date(e.spent_on)}</time>
  <p><b>${esc(e.item)}</b>　${Number(e.amount).toLocaleString('zh-TW')} 元</p>
  <p>${line([CATEGORY[e.category], e.place, e.note])}</p></li>`;

// rows 是 null 代表讀不到（和「沒有紀錄」要分清楚）
function section(title, rows, render) {
  const body = rows === null ? '<p class="hint" role="alert">暫時讀不到，資料不會不見，請稍後再試。</p>'
    : rows.length ? `<ul class="records__list">${rows.map(render).join('')}</ul>`
      : '<p class="hint">還沒有紀錄。</p>';
  return `<details class="records__sec" open><summary>${title}${rows?.length ? `（${rows.length}）` : ''}</summary>${body}</details>`;
}

export function recordsHtml({ pets, pet, logs, checks, reminders, expenses }) {
  const switcher = pets.length > 1
    ? `<div class="chips" role="group" aria-label="切換寵物">${pets.map((p) =>
      `<button type="button" class="chip" data-pet="${esc(p.id)}" aria-pressed="${p.id === pet.id}">${esc(p.name)}</button>`).join('')}</div>`
    : '';
  const profile = line([pet.species === 'dog' ? '狗' : '貓', Number(pet.weight_kg) && `${Number(pet.weight_kg)} 公斤`, pet.adopted_on && `到家日 ${date(pet.adopted_on)}`]);
  return shell(`${topbar(`${esc(pet.name)}的檔案與紀錄`, '#/review')}
    ${switcher}
    <p class="hint">${profile}</p>
    ${section('之前的建議', checks, checkRow)}
    ${disclaimer()}
    ${section('每日紀錄', logs, logRow)}
    ${section('提醒', reminders, reminderRow)}
    ${section('之前的花費紀錄', expenses, expenseRow)}
    ${disclaimer()}`, 'settings');
}

async function soft(load) {
  try {
    return await load();
  } catch (err) {
    console.error(err);
    return null;
  }
}

export async function view() {
  const { pet, pets } = S;
  if (!pet) return shell(`${topbar('檔案與紀錄', '#/home')}<p class="hint">還沒有寵物檔案。</p><a class="btn btn--primary" href="#/pet/new">建立檔案</a>`, 'settings');
  const db = await import('../db.js');
  const [logs, checks, reminders, expenses] = await Promise.all([
    soft(() => db.listLogs(pet.id, undefined, 1000)),
    soft(() => db.listChecks(pet.id, 1000)),
    soft(() => db.listReminders(pet.id)),
    soft(() => db.listExpenses(pet.id, '0001-01-01', '9999-12-31')),
  ]);
  return recordsHtml({ pets, pet, logs, checks, reminders, expenses });
}

export function bind(root) {
  root.querySelectorAll('[data-pet]').forEach((button) => button.addEventListener('click', () => {
    selectPet(button.dataset.pet);
    go('#/records');
  }));
}
