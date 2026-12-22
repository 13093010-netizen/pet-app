// advice-screen
// 回顧（回顧.png）：體重曲線、今天的數字、療程、觀察提醒、三種紀錄、相簿
import { shell, topbar, disclaimer, pointsBadge, petAvatar, toast, toastAfterNav, go } from '../ui.js';
import { S } from '../state.js';
import { FIELDS, observations, steadyFields, weightSeries, valueText } from '../logic/observe.js';
import { addPhoto, firstPhoto, isStorageMissing } from '../logic/album.js';
import { journeyDay } from '../logic/journey.js';
import { loadEquipped } from '../logic/cosmetics.js';
import { stickerHtml } from '../cosmetic-art.js';
import { dueToday, nextDate } from '../rules.js';
import { errText } from '../errors.js';
import { esc, todayISO, toISO, addDays, daysBetween, fmtDate, store } from '../util.js';

// 曲線的座標照設計稿（338×179 的卡片）
const W = 338;
const H = 179;
const pct = (v, total) => `${((v / total) * 100).toFixed(2)}%`;

function chart(series, pet, today) {
  // 到家不到 8 天時，從到家那天畫起
  const eightAgo = addDays(today, -7);
  const start = pet.adopted_on > eightAgo && pet.adopted_on <= today ? pet.adopted_on : eightAgo;
  const points = series.filter((p) => p.date >= start && p.date <= today);
  const head = '<h2>體重</h2><span class="weight__range">近 8 天</span>';
  if (!points.length) return `<a class="weight" href="#/record/weight">${head}<p class="weight__empty">還沒有體重紀錄<br>點這裡記第一筆</p></a>`;

  const low = Math.min(...points.map((p) => p.kg));
  const high = Math.max(...points.map((p) => p.kg));
  const span = daysBetween(start, today) || 1;
  const xy = points.map((p) => [
    start === today ? 303 : 29 + (daysBetween(start, p.date) / span) * 274,
    high === low ? 98 : 125 - ((p.kg - low) / (high - low)) * 54,
  ]);
  const label = (cls, [x, y], text) => `<span class="${cls}" style="left:${pct(x, W)};top:${pct(y, H)}">${text}</span>`;
  const last = points.at(-1);
  return `<a class="weight" href="#/record/weight" aria-label="體重曲線，最新 ${last.kg} 公斤，點這裡記體重">${head}
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <line x1="29" y1="147" x2="308" y2="147"/>
      <polyline points="${xy.map((p) => p.map((n) => Math.round(n * 10) / 10).join(',')).join(' ')}"/>
      ${xy.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === xy.length - 1 ? 5.5 : 3.3}"/>`).join('')}
    </svg>
    ${points.length > 1 ? label('weight__first', [xy[0][0], xy[0][1] - 16], points[0].kg) : ''}
    ${label('weight__last', [xy.at(-1)[0], xy.at(-1)[1] - 18], last.kg)}
    <span class="weight__from">D${journeyDay(pet.adopted_on, start).day}</span>
    <span class="weight__to">${last.date === today ? '今天' : fmtDate(last.date, false)}</span>
  </a>`;
}

function trend(series) {
  if (series.length < 2) return '目前';
  const diff = series.at(-1).kg - series[0].kg;
  if (Math.abs(diff) < 0.05) return '持平';
  const steady = series.every((p, i) => !i || (p.kg - series[i - 1].kg) * diff >= 0);
  return `${steady ? '穩定' : ''}${diff > 0 ? '增加' : '下降'}`;
}

const isMed = (r, today) => ['med', 'medicine'].includes(r.kind) && r.enabled
  && !(r.freq === 'once' && r.last_done && r.last_done < today);

function treatment(r, today) {
  const day = r.created_at ? Math.max(1, daysBetween(toISO(new Date(r.created_at)), today) + 1) : 1;
  const total = Number(r.title.match(/(\d+)\s*天/)?.[1]) || 0; // 資料表沒有療程天數，名稱有寫才畫格子
  const done = r.last_done === today;
  const due = dueToday(r, today);
  const steps = total > 0 && total <= 14
    ? `<div class="course__steps" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i${i < Math.min(day, total) ? ' class="on"' : ''}></i>`).join('')}</div>`
    : '';
  return `<section class="course">
    <div class="course__head"><h2>${esc(r.title)}</h2><span>第 ${day}${total ? ` / ${total}` : ''} 天</span></div>
    ${steps}
    <div class="course__foot">
      <span>${done ? '今天已經吃藥了' : due ? '今天還沒吃藥' : `下次 ${fmtDate(r.next_date, false)}`}</span>
      ${due || done ? `<button type="button" data-med="${esc(r.id)}"${done ? ' disabled' : ''}>今天吃藥了</button>` : ''}
    </div>
  </section>`;
}

const BURST = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M8 1v4M8 11v4M1 8h4M11 8h4M3 3l2.8 2.8M10.2 10.2L13 13M13 3l-2.8 2.8M5.8 10.2L3 13"/></svg>';

// 全部都是規則算的；之後真的接上 AI，才把那一則標成 AI 觀察
function observationLines(logs, pet, today) {
  const line = (text, cls = '', extra = '') => `<div class="observe${cls}">${BURST}<p>觀察提醒：${text}</p>${extra}</div>`;
  const found = observations(logs, today, pet.species);
  if (found.length) {
    return found.map((o) => line(
      o.level ? o.text : `${esc(pet.name)}${esc(o.text)}`,
      o.level ? ` observe--${o.level}` : '',
      o.emergency ? `<button type="button" data-emergency="${o.emergency}">看緊急建議</button>` : '',
    )).join('');
  }
  const steady = steadyFields(logs, today);
  return line(steady.length ? `最近兩天的${steady.join('、')}紀錄，沒有看到明顯的變化。` : '再記錄幾天就能比較');
}

const filePick = (name, body, cls) => `<label class="${cls}">${body}<input class="sr-only" type="file" accept="image/*" data-photo="${name}"></label>`;

export function reviewHtml({ pet, points = 0, logs = [], reminders = [], photo = null, today = todayISO(), failed = false, cosmetics = {} }) {
  const journey = journeyDay(pet.adopted_on, today);
  const series = weightSeries(logs);
  const kg = series.at(-1)?.kg ?? (Number(pet.weight_kg) || null);
  const water = valueText(logs.find((l) => l.log_date === today), 'water');
  return shell(`<div class="review">
    <h1 class="sr-only">回顧</h1>
    <div class="review__points">${pointsBadge(points)}</div>
    <header class="review__head">
      ${petAvatar(pet, 54, cosmetics.frame)}
      <p>${esc(pet.name)}${stickerHtml(cosmetics.sticker)}和相遇的<br><b>${journey.label}</b></p>
    </header>
    ${failed ? '<p class="hint" role="alert">紀錄暫時讀不到，請稍後再打開一次。</p>' : ''}
    ${chart(series, pet, today)}
    <div class="review__grid">
      <div class="review__main">
        <div class="review__stats">
          <a class="stat" href="#/record/weight"><b>${kg ? `${kg} kg` : '— kg'}</b><span>體重・${kg ? trend(series) : '還沒記'}</span></a>
          <a class="stat" href="#/record/water"><b>${water ?? '—'}</b><span>今天喝水</span></a>
        </div>
        ${reminders.filter((r) => isMed(r, today)).map((r) => treatment(r, today)).join('')}
        ${observationLines(logs, pet, today)}
      </div>
      <nav class="review__logs" aria-label="過去的紀錄">
        <a href="#/review/water">飲水紀錄</a><a href="#/review/food">飲食紀錄</a><a href="#/review/urine">小便紀錄</a>
      </nav>
    </div>
    ${disclaimer()}
    <div class="review__photos">
      <a class="album-tile" href="#/review/album">相簿</a>
      ${filePick('first', `<span class="first__card"><span class="first__text">第一天帶<br>${esc(pet.name)}回家<br>的樣子</span>${photo ? `<img src="${esc(photo)}" alt="第一天帶${esc(pet.name)}回家的照片">` : ''}</span>`, 'first')}
    </div>
    <a class="card__link" href="#/records">${esc(pet.name)}的檔案與紀錄</a>
  </div>`, 'review');
}

export function fieldHtml(key, logs) {
  const { label } = FIELDS[key];
  const rows = logs.map((l) => [l.log_date, valueText(l, key)]).filter(([, v]) => v !== null);
  return shell(`${topbar(`${label}紀錄`, '#/review')}
    <a class="btn btn--primary" href="#/record/${key}">記今天的${label}</a>
    ${rows.length
    ? `<ul class="rows">${rows.map(([date, v]) => `<li><time>${fmtDate(date)}</time><b>${esc(v)}</b></li>`).join('')}</ul>`
    : `<p class="hint">還沒有${label}紀錄。</p>`}`, 'review');
}

export function albumHtml(pet, photos, note = '') {
  return shell(`${topbar('相簿', '#/review')}
    ${filePick('add', '＋ 新增照片', 'btn btn--primary album-add')}
    ${note ? `<p class="hint">${note}</p>` : ''}
    ${photos.length
    ? `<ul class="album">${photos.map((p) => `<li><a href="${esc(p.url)}" target="_blank" rel="noopener"><img src="${esc(p.url)}" alt="${esc(pet.name)}的照片" loading="lazy"></a></li>`).join('')}</ul>`
    : note ? '' : `<p class="hint">還沒有照片，放第一張${esc(pet.name)}的照片吧。</p>`}`, 'review');
}

// 資料庫還沒更新或網路不穩時，畫面照樣打得開
async function soft(load, fallback, onFail) {
  try {
    return await load();
  } catch (err) {
    console.error(err);
    onFail?.(err);
    return fallback;
  }
}

const firstKey = (petId) => `firstPhoto:${petId}`;
let shown = []; // 畫面上的提醒，給吃藥按鈕用

export async function view(arg) {
  const { pet } = S;
  // 還沒有寵物：先留空，bind 會帶去建立檔案
  if (!pet) return shell('<h1 class="sr-only">回顧</h1>', 'review');
  const db = await import('../db.js');

  if (arg === 'album') {
    let note = '';
    const photos = await soft(() => db.listAlbum(pet.id), [], (err) => { note = isStorageMissing(err) ? '照片功能準備中' : '照片暫時讀不到'; });
    return albumHtml(pet, photos, note);
  }
  if (FIELDS[arg]?.level) return fieldHtml(arg, await db.listLogs(pet.id));

  let failed = false;
  const [points, logs, reminders, photos] = await Promise.all([
    soft(db.pointsBalance, S.points),
    soft(() => db.listLogs(pet.id), [], () => { failed = true; }),
    soft(() => db.listReminders(pet.id), []),
    soft(() => db.listAlbum(pet.id), []),
  ]);
  S.points = points;
  shown = reminders;
  const cosmetics = loadEquipped(store, S.session?.user?.id);
  return reviewHtml({ pet, points, logs, reminders, failed, cosmetics, photo: firstPhoto(photos, store(firstKey(pet.id))) });
}

export function bind(root, arg) {
  const { pet } = S;
  if (!pet) return location.replace('#/pet/new');

  root.querySelectorAll('[data-photo]').forEach((input) => input.addEventListener('change', async () => {
    const [file] = input.files;
    if (!file) return;
    const first = input.dataset.photo === 'first';
    input.disabled = true;
    toast('照片上傳中…');
    try {
      const db = await import('../db.js');
      const { url } = await addPhoto(db, pet.id, file, { first });
      if (first) store(firstKey(pet.id), url);
      toastAfterNav('照片存好了');
      go(arg === 'album' ? '#/review/album' : '#/review');
    } catch (err) {
      console.error(err);
      toast(isStorageMissing(err) ? '照片功能準備中' : errText(err), true);
      input.disabled = false;
      input.value = '';
    }
  }));

  root.querySelectorAll('[data-emergency]').forEach((button) => button.addEventListener('click', async () => {
    const { openEmergency } = await import('./help.js');
    openEmergency(button.dataset.emergency, '今天沒有尿尿');
  }));

  root.querySelectorAll('[data-med]').forEach((button) => button.addEventListener('click', async () => {
    const r = shown.find((x) => x.id === button.dataset.med);
    button.disabled = true;
    try {
      const db = await import('../db.js');
      const today = todayISO();
      await db.saveReminder({ id: r.id, last_done: today, next_date: nextDate(r, today) ?? r.next_date });
      toastAfterNav('記下今天吃藥了');
      go('#/review');
    } catch (err) {
      console.error(err);
      toast(errText(err), true);
      button.disabled = false;
    }
  }));
}
