// 共用外殼。畫面模組從這裡拿，app.js 也會轉出同一組函式
import { DISCLAIMER } from './content.js';
import { ICONS } from './icons.js';
import { frameDeco } from './cosmetic-art.js';
import { S } from './state.js';
import { esc } from './util.js';

const TABS = [['home', '主頁'], ['shop', '商店'], ['help', '求助'], ['review', '回顧'], ['settings', '個人設定']];

function nav(on) {
  return `<nav class="nav" aria-label="主選單">${TABS.map(([key, label]) =>
    `<a class="nav__item nav__item--${key}" href="#/${key}" aria-label="${label}"${on === key ? ' aria-current="page"' : ''}>${ICONS[key]}</a>`).join('')}</nav>`;
}

// navOn 是目前分頁；不給就不顯示底部選單。bleed 給滿版畫面（登入、啟動）
export function shell(body, navOn = null, { bleed = false } = {}) {
  const cls = ['phone', navOn ? 'phone--nav' : '', bleed ? 'phone--bleed' : ''].filter(Boolean).join(' ');
  return `<main class="${cls}">${body}</main>${navOn ? nav(navOn) : ''}`;
}

export function topbar(title, back) {
  return `<div class="topbar">
    ${back ? `<a class="icon-btn" href="${back}" aria-label="返回">${ICONS.back}</a>` : ''}
    <h1 class="page-title">${title}</h1>
  </div>`;
}

export function disclaimer() {
  return `<aside class="disclaimer" aria-label="使用提醒">${ICONS.info}<p>${DISCLAIMER}</p></aside>`;
}

export function pointsBadge(points = S.points) {
  return `<span class="points" aria-label="目前點數 ${esc(points)}">${ICONS.heart}<b>${esc(points)}</b></span>`;
}

// 寵物頭像：有照片用照片（疊在橘貓上面，載不到時看得到貓），沒有就是橘貓
const CAT_HEAD = `<svg aria-hidden="true" viewBox="0 0 54 54">
  <path style="fill:var(--orange)" d="M3 54L5 33Q8 33 9 36L10 54ZM12 54L14 30L18 22Q19 20 21 23L24 28H36L39 23Q41 20 42 22L45 30L47 54Z"/>
  <path style="fill:var(--brown)" d="M16 28L19 24L22 28ZM38 28L41 24L44 28ZM27 41H33L30 45Z"/>
  <path d="M30 45V48M26 48Q28 51 30 48Q32 51 34 48" fill="none" style="stroke:var(--brown)" stroke-width="1.2" stroke-linecap="round"/>
  <g style="fill:var(--white)"><circle cx="23" cy="37" r="5"/><circle cx="37" cy="37" r="5"/></g>
  <g style="fill:var(--ink)"><circle cx="23" cy="37" r="3"/><circle cx="37" cy="37" r="3"/></g>
</svg>`;

// frame 是裝備中的大頭框
export function petAvatar(pet, size = 54, frame) {
  const img = pet?.photo_url ? `<img src="${esc(pet.photo_url)}" alt="">` : '';
  const avatar = `<span class="avatar" style="width:${Number(size)}px;height:${Number(size)}px">${CAT_HEAD}${img}</span>`;
  const deco = frameDeco(frame);
  return deco === null ? avatar : `<span class="avatar-frame avatar-frame--${frame}">${avatar}${deco}</span>`;
}

// iPhone 安裝教學：浮在畫面上，按過「知道了」就不再出現
export function installCardHtml() {
  return `<aside class="card install" role="dialog" aria-labelledby="install-title">
    <h2 class="card-title" id="install-title">iPhone 要先「加入主畫面」才能收到提醒</h2>
    <ol>
      <li>用 Safari 打開這個網頁</li>
      <li>按下方的「分享」按鈕</li>
      <li>選「加入主畫面」，再按「新增」</li>
      <li>從主畫面的 FurEver 圖示打開，再登入一次</li>
    </ol>
    <button type="button" class="btn btn--primary">知道了</button>
  </aside>`;
}

export function showInstallGuide(onClose) {
  document.body.insertAdjacentHTML('beforeend', installCardHtml());
  const card = document.querySelector('.install');
  card.querySelector('button').addEventListener('click', () => { card.remove(); onClose(); });
}

export function render(html) {
  document.getElementById('app').innerHTML = html;
  window.scrollTo(0, 0);
}

export function go(hash) {
  if (location.hash === hash) window.dispatchEvent(new Event('hashchange'));
  else location.hash = hash;
}

// 換畫面時舊的提示會被收掉，要跟到下一個畫面的提示先排隊
let queued;
export function toastAfterNav(msg, bad = false) {
  queued = [msg, bad];
}
export function flushToast() {
  if (queued) toast(...queued);
  queued = undefined;
}

let toastTimer;
export function toast(msg, bad = false) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = `toast show ${bad ? 'bad' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), 2600);
}
