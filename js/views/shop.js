// 商店（商店.png）：捐飼料（示意）和外觀兌換。活動海報換成自己的橫幅，不放任何品牌
import { shell, pointsBadge, toast, toastAfterNav, go } from '../ui.js';
import { journeyDay, pointsSum } from '../logic/journey.js';
import { canSpend } from '../logic/wellbeing.js';
import { categoryOf, loadEquipped, toggleEquipped } from '../logic/cosmetics.js';
import { svg, fishShape, boneShape, spark, star, bow, frameShapes, stickerArt, PERSON } from '../cosmetic-art.js';
import { isMissing } from '../logic/account.js';
import { S } from '../state.js';
import { errText } from '../errors.js';
import { esc, todayISO, store } from '../util.js';

const SOON = '功能準備中';
const GOAL = 10000;
const MEAL = 150;
const CERTIFICATE = 300;

const SHELVES = [
  { title: '大頭貼', items: [
    { id: 'sticker-fish', name: '小魚貼紙', cost: 50 },
    { id: 'sticker-bone', name: '骨頭貼紙', cost: 50 },
    { id: 'sticker-dog', name: '小狗貼紙', cost: 50 },
    { id: 'sticker-cat', name: '小貓貼紙', cost: 80 },
  ].map((i) => ({ ...i, art: stickerArt(i.id) })) },
  { title: '大頭框', items: [
    { id: 'frame-fish', name: '小魚大頭框', cost: 100 },
    { id: 'frame-bow', name: '蝴蝶結大頭框', cost: 100 },
    { id: 'frame-plain', name: '簡單大頭框', cost: 50 },
    { id: 'frame-star', name: '星星大頭框', cost: 100 },
  ].map((i) => ({ ...i, art: svg(PERSON + frameShapes(i.id)) })) },
];

const THEME = { id: 'theme-lilac', name: '薰衣草主題', cost: 200 };
const themeArt = svg(`
  <rect style="fill:var(--lilac)" x="4" y="4" width="150" height="72" rx="8"/>
  <path style="fill:var(--cyan)" opacity=".6" d="M6 76Q79 18 152 76Z"/><path style="fill:var(--cyan)" d="M34 76Q79 42 124 76Z"/>
  <text style="fill:var(--ink)" x="14" y="21" font-size="11">DAY6</text>
  ${[0, 46, 92].map((y) => `<rect style="fill:var(--lilac)" x="164" y="${2 + y}" width="128" height="37" rx="8"/>
    <path style="fill:var(--cyan)" d="M262 ${2 + y}h24v30l-12-7-12 7z"/><text style="fill:var(--white)" x="274" y="${17 + y}" font-size="10" font-weight="700" text-anchor="middle">+10</text>
    <text style="fill:var(--ink)" x="222" y="${24 + y}" font-size="7" text-anchor="middle">量體重並記錄</text>${star('star-yellow', 260, 38 + y, 0.8)}`).join('')}
  ${star('star-yellow', 4, 6, 1.2)}${star('star-yellow', 154, 34, 0.7)}${star('star-yellow', 34, 70, 0.7)}${star('star-yellow', 182, 3, 0.7)}`, '-6 -6 302 140');

const ARROW = '<button type="button" class="shelf__more" aria-label="更多造型">→</button>';
function goods(item, art, owned, equipped, cls) {
  const has = owned.includes(item.id);
  const used = has && equipped[categoryOf(item.id)] === item.id;
  const word = !has ? '' : used ? '使用中' : '使用';
  return `<button type="button" class="${cls}" data-item="${item.id}" data-cost="${item.cost}" data-name="${item.name}"${has ? ' data-owned' : ''} aria-label="${item.name}，${has ? word : `${item.cost} 點`}"${has ? ` aria-pressed="${used}"` : ''}>
    <span class="goods__art">${art}</span>${word ? `<small class="goods__state">${word}</small>` : ''}
  </button>`;
}

const shelf = (title, body) => `<section class="shelf" data-name="${title}">
  <h3 class="shelf__tab">${title}</h3>
  <div class="shelf__body">${body}${ARROW}</div>
</section>`;

// 第一排（大頭貼）是米色大卡：右上角綠色標籤、下面「查看更多」
const featured = (title, body) => `<section class="shelf shelf--featured" data-name="${title}">
  <h3 class="shelf__tab">${title}</h3>
  <div class="shelf__body">${body}</div>
  <button type="button" class="shelf__more shelf__more--wide">查看更多 <span aria-hidden="true">→</span></button>
</section>`;

const ICON_BOWL = svg('<path d="M4 12h16a8 8 0 0 1-16 0zM9 8q-2-2 0-4M15 8q-2-2 0-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', '0 0 24 24');
const ICON_CAP = svg('<path d="M2 9l10-5 10 5-10 5zM6 12v5q6 4 12 0v-5M22 9v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>', '0 0 24 24');

const perk = (id, icon, title, sub, cost) => `<button type="button" class="perk" id="${id}" data-name="${title}" aria-label="${title}，${sub}，${cost} 點">
  <span class="perk__icon">${icon}</span><span class="perk__text"><b>${title}</b><small>${sub}</small></span>
</button>`;

export function shopHtml({ points = 0, total = 0, owned = [], equipped = {} }) {
  const percent = Math.min(100, Math.round(total / GOAL * 100));
  const have = owned.includes('certificate');
  return shell(`<div class="shop">
    <h1 class="sr-only">商店</h1>
    <div class="shop__points">${pointsBadge(points)}</div>
    <label class="shop__search">${svg('<circle cx="11" cy="11" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M17 17l5 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>', '0 0 24 24')}
      <span class="sr-only">搜尋商店</span><input type="search" id="search" autocomplete="off"></label>
    <h2 class="sr-only">本期活動海報</h2>
    <div class="banners" id="banners" aria-roledescription="輪播" aria-label="本期活動">
      <section class="banner" aria-label="第 1 張，共 3 張">
        <h3>一起捐飼料給收容所（示意）</h3>
        <div class="banner__bar" role="progressbar" aria-label="捐給收容所（示意）" aria-valuemin="0" aria-valuemax="${GOAL}" aria-valuenow="${esc(Math.min(total, GOAL))}"><span style="width:${percent}%"></span></div>
        <p class="banner__count"><b>${Number(total).toLocaleString('zh-TW')}</b> / 10,000 點</p>
        <p>大家累積到 1 萬點，就捐一袋飼料給收容所</p>
      </section>
      <section class="banner" aria-label="第 2 張，共 3 張">
        <h3>新手畢業證書</h3>
        <p class="banner__big">陪伴 30 天</p>
        <p>走完 30 天的陪伴期，就能用點數領取自己的畢業證書</p>
      </section>
      <section class="banner" aria-label="第 3 張，共 3 張">
        <h3>每天的任務都能拿點數</h3>
        <p class="banner__big">+10 / +20</p>
        <p>完成主頁的「今天的任務」，點數可以換大頭貼、大頭框和主題</p>
      </section>
    </div>
    <div class="banners__dots" aria-hidden="true"><i class="on"></i><i></i><i></i></div>
    <section class="week"><h2>本週活動：一起捐飼料</h2><p>大家累積到 1 萬點，就捐一袋飼料給收容所</p></section>
    <div class="shop__perks">
      ${perk('donate', ICON_BOWL, '捐一餐給收容所', '點數換成飼料捐出', MEAL)}
      ${perk('certificate', ICON_CAP, '新手畢業證書', have ? '已領取' : '完成 30 天後可領取', CERTIFICATE)}
    </div>
    <div class="shop__shelves">
      <h2 class="shop__title">商店</h2>
      ${SHELVES.map((s, n) => (n ? shelf : featured)(s.title, s.items.map((i) => goods(i, i.art, owned, equipped, 'goods')).join(''))).join('')}
      ${shelf('主題', goods(THEME, themeArt, owned, equipped, 'theme'))}
      <p class="hint" id="nothing" hidden>找不到符合的項目。</p>
    </div>
  </div>`, 'shop', { bleed: false });
}

const ownedKey = () => `owned:${S.session?.user?.id}`;
function localOwned() {
  try {
    const list = JSON.parse(store(ownedKey()) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

let state = { points: 0, owned: [] };
const userId = () => S.session?.user?.id;
let missing = false; // 資料庫還沒更新

async function soft(load, fallback) {
  try {
    return await load();
  } catch (err) {
    console.error(err);
    if (isMissing(err)) missing = true;
    return fallback;
  }
}

export async function view() {
  if (!S.session) return shopHtml({ points: S.points });
  missing = false;
  const db = await import('../db.js');
  const [rows, total] = await Promise.all([soft(db.pointsRows, []), soft(db.donationTotal, 0)]);
  const redeemed = rows.map((r) => r.reason?.match(/^redeem:(.+)$/)?.[1]).filter(Boolean);
  S.points = pointsSum(rows);
  state = { points: S.points, owned: [...new Set([...redeemed, ...localOwned()])] };
  return shopHtml({ ...state, total, equipped: loadEquipped(store, userId()) });
}

export function bind(root) {
  if (missing) toast(SOON);

  // 活動海報可以左右滑（Figma 原型：拖曳換下一張），下面的點跟著換
  const track = root.querySelector('#banners');
  const dots = root.querySelectorAll('.banners__dots i');
  track.addEventListener('scroll', () => {
    const n = Math.round(track.scrollLeft / track.clientWidth);
    dots.forEach((d, i) => d.classList.toggle('on', i === n));
  }, { passive: true });

  let busy = false;
  // 花點數：先看夠不夠，再問一次，成功後重畫（點數和進度都會變）
  async function spend(cost, question, work, done) {
    if (busy) return;
    if (missing) return toast(SOON);
    if (!canSpend(state.points, cost)) return toast(`點數不夠，需要 ${cost} 點`);
    if (!confirm(question)) return;
    busy = true;
    try {
      await work(await import('../db.js'));
      toastAfterNav(done);
      go('#/shop');
    } catch (err) {
      console.error(err);
      toast(isMissing(err) ? SOON : errText(err), true);
    }
    busy = false;
  }

  const redeem = (id, cost, name) => spend(cost, `用 ${cost} 點兌換「${name}」？`, async (db) => {
    await db.redeemCosmetic(id, cost);
    store(ownedKey(), JSON.stringify([...new Set([...localOwned(), id])]));
  }, `換到「${name}」了`);

  root.querySelector('#donate').addEventListener('click', () =>
    spend(MEAL, `把 ${MEAL} 點投入捐飼料進度（示意）？`, (db) => db.donatePoints(MEAL), '謝謝你，點數已投入（示意）'));

  root.querySelector('#certificate').addEventListener('click', () => {
    if (state.owned.includes('certificate')) return go('#/graduation');
    if (!S.pet || !journeyDay(S.pet.adopted_on, todayISO()).graduated) return toast('完成 30 天後可領取');
    redeem('certificate', CERTIFICATE, '新手畢業證書');
  });

  root.querySelectorAll('[data-item]').forEach((button) => button.addEventListener('click', () => {
    const { item, cost, name } = button.dataset;
    if ('owned' in button.dataset) { // 擁有的：使用；再點一次取下
      const on = toggleEquipped(store, userId(), item);
      toastAfterNav(on ? `換上「${name}」了` : `取下「${name}」了`);
      return go('#/shop');
    }
    redeem(item, Number(cost), name);
  }));

  root.querySelectorAll('.shelf__more').forEach((button) => button.addEventListener('click', () => toast('更多造型準備中')));

  root.querySelector('#search').addEventListener('input', (e) => {
    const term = e.target.value.trim();
    const matches = (el) => !term || el.dataset.name.includes(term);
    root.querySelectorAll('.perk').forEach((el) => (el.hidden = !matches(el)));
    root.querySelectorAll('.shelf').forEach((section) => {
      section.hidden = !matches(section) && ![...section.querySelectorAll('[data-item]')].some(matches);
    });
    root.querySelector('#nothing').hidden = Boolean(root.querySelector('.perk:not([hidden]), .shelf:not([hidden])'));
  });
}
