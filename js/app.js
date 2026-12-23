// =========================================================
// 毛孩安心指南（FurEver）：路由和共用外殼
// 每個畫面是 js/views/ 裡的一個模組：view(arg) 回傳 HTML，bind(root, arg) 掛事件。
// =========================================================
import * as db from './db.js';
import { parseRoute, guard, landing } from './logic/route.js';
import { S, setPets, clearUser } from './state.js';
import { shell, topbar, disclaimer, toast, render, go, pointsBadge, flushToast, showInstallGuide } from './ui.js';
import { needsInstallGuide } from './logic/install.js';
import { unsubscribePush } from './push.js';
import * as reminders from './views/reminders.js';
import * as survey from './views/survey.js';
import { errText } from './errors.js';
import { esc, todayISO, store } from './util.js';
import { carryOver, pendingAssessment, pendingWorry } from './logic/assess.js';
import * as splash from './views/splash.js';
import * as start from './views/start.js';
import * as auth from './views/auth.js';
import * as home from './views/home.js';
import * as shop from './views/shop.js';
import * as help from './views/help.js';
import * as review from './views/review.js';
import * as settings from './views/settings.js';
import * as assess from './views/assess.js';
import * as petForm from './views/pet-form.js';
import * as struggle from './views/struggle.js';
import * as chat from './views/chat.js';
import * as graduation from './views/graduation.js';
import * as record from './views/record.js';
import * as records from './views/records.js';
import * as trend from './views/trend.js';

export { shell, topbar, disclaimer, toast, render, go, pointsBadge };

const VIEWS = { start, auth, home, shop, help, review, settings, assess, pet: petForm, struggle, chat, graduation, record, records, reminders, survey, trend };
// Logo 頁至少停留 2.5 秒，點一下可以提早跳過
const SPLASH_MS = 2500;
let petsLoaded = false; // 讀取失敗時不能當成「沒有寵物」

export async function loadPets(preferId) {
  setPets(await db.listPets(), preferId);
  petsLoaded = true;
}

// 登入後把註冊前做完的評估存進帳號。失敗就留著暫存，下次再試
async function carryAssessment() {
  try {
    return await carryOver(db, todayISO());
  } catch (err) {
    console.error(err);
    return false;
  }
}

let latest = 0; // 畫面載入比較慢時，只畫最後一次要求的那個

async function route() {
  const ticket = ++latest;
  const { name, params } = parseRoute(location.hash);
  document.getElementById('toast')?.classList.remove('show');

  const to = guard(name, { loggedIn: Boolean(S.session), hasPet: petsLoaded ? S.pets.length > 0 : undefined });
  if (to) return location.replace(to); // replace：按返回不會又被帶回來

  const screen = VIEWS[name] || home;
  const arg = params.join('/') || undefined;
  try {
    const html = await screen.view(arg);
    if (ticket !== latest) return;
    render(html);
    screen.bind?.(document.getElementById('app'), arg);
    flushToast();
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
      const carried = await carryAssessment();
      go(landing({ hasPet: S.pets.length > 0, carried }));
    }, 0);
  } else if (!session && was) {
    clearUser();
    petsLoaded = false;
    pendingAssessment.clear();
    pendingWorry.clear(); // 不要帶到下一個登入的人身上
    unsubscribePush();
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
  // 點一下 Logo 就跳過（Figma 原型：Logo起始頁 點擊 → 登入頁）
  const shown = new Promise((done) => {
    setTimeout(done, SPLASH_MS);
    document.getElementById('app').addEventListener('click', done, { once: true });
  });
  try {
    S.session = await db.getSession();
    if (S.session) {
      await loadPets();
      // 點確認信回來時，一開啟就已經登入
      if (await carryAssessment() && !S.pets.length) history.replaceState(null, '', '#/pet/new');
    }
  } catch (err) {
    console.error(err);
  }
  await shown;
  db.onAuthChange(onSession);
  window.addEventListener('hashchange', () => route());
  route();
  guideInstall();
}

function guideInstall() {
  const standalone = navigator.standalone === true || Boolean(window.matchMedia?.('(display-mode: standalone)').matches);
  if (needsInstallGuide({ ua: navigator.userAgent, standalone }) && !store('installGuide')) {
    showInstallGuide(() => store('installGuide', 'seen'));
  }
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
