// 共用外殼。畫面模組從這裡拿，app.js 也會轉出同一組函式
import { DISCLAIMER } from './content.js';
import { ICONS } from './icons.js';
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
  return `<span class="points" aria-label="目前點數 ${esc(points)}">${ICONS.star}<b>${esc(points)}</b></span>`;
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
