// =========================================================
// 毛孩安心指南（FurEver）：路由和共用外殼
// 每個畫面是 js/views/ 裡的一個模組：view(arg) 回傳 HTML，bind(root, arg) 掛事件。
// =========================================================
import * as db from './db.js';
import { parseRoute } from './logic/route.js';
import { S, setPets, clearUser } from './state.js';
import { shell, topbar, disclaimer, toast, render, go, pointsBadge } from './ui.js';
import { errText } from './errors.js';
import { esc } from './util.js';
import * as splash from './views/splash.js';
import * as start from './views/start.js';
import * as auth from './views/auth.js';
import * as home from './views/home.js';
import * as shop from './views/shop.js';
import * as help from './views/help.js';
import * as review from './views/review.js';
import * as settings from './views/settings.js';

export { shell, topbar, disclaimer, toast, render, go, pointsBadge };

const VIEWS = { start, auth, home, shop, help, review, settings };
const PUBLIC = new Set(['auth']); // 不用登入就能看的畫面
const SPLASH_MS = 1200;

export async function loadPets(preferId) {
  setPets(await db.listPets(), preferId);
}

let latest = 0; // 畫面載入比較慢時，只畫最後一次要求的那個

async function route() {
  const ticket = ++latest;
  const { name, params } = parseRoute(location.hash);
  document.getElementById('toast')?.classList.remove('show');

  if (!S.session && !PUBLIC.has(name)) return go('#/auth');
  if (S.session && name === 'auth') return go('#/home');

  const screen = VIEWS[name] || home;
  const arg = params.join('/') || undefined;
  try {
    const html = await screen.view(arg);
    if (ticket !== latest) return;
    render(html);
    screen.bind?.(document.getElementById('app'), arg);
  } catch (err) {
    console.error(err);
    if (ticket !== latest) return;
    render(shell(`${topbar('載入失敗')}<section class="card"><p>${esc(errText(err))}</p><button class="btn btn--primary" id="reload">重新整理</button></section>`));
    document.getElementById('reload').addEventListener('click', () => location.reload());
  }
}

function onSession(session) {
  const was = S.session?.user?.id;
  S.session = session;
  if (session && session.user.id !== was) {
    // 在 onAuthStateChange 的回呼裡直接呼叫資料庫會卡住，所以延後執行
    setTimeout(async () => {
      try { await loadPets(); } catch (err) { console.error(err); }
      go(S.pets.length ? '#/home' : '#/start');
    }, 0);
  } else if (!session && was) {
    clearUser();
    go('#/auth');
  }
}

async function boot() {
  const theme = getComputedStyle(document.documentElement).getPropertyValue('--cream').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme);

  render(await splash.view());
  if (!db.configured) {
    return render(shell(`${topbar('尚未設定資料庫')}<section class="card"><p>請在 config.js 填入 Supabase 的網址和金鑰，再重新整理。</p></section>`));
  }
  const shown = new Promise((done) => setTimeout(done, SPLASH_MS));
  try {
    S.session = await db.getSession();
    if (S.session) await loadPets();
  } catch (err) {
    console.error(err);
  }
  await shown;
  db.onAuthChange(onSession);
  window.addEventListener('hashchange', route);
  route();
}

boot();

if ('serviceWorker' in navigator) {
  let reloaded = false;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update();
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); });
      })
      .catch(() => {});
  });
}
