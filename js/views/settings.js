// 個人設定（個人設定.png）：等級、檔案與紀錄、緊急照顧人、資料與隱私、帳號按鈕
import { shell, petAvatar, pointsBadge, toast, toastAfterNav, go } from '../ui.js';
import { setMoodConsent } from '../logic/assess.js';
import { loadEquipped } from '../logic/cosmetics.js';
import { stickerHtml } from '../cosmetic-art.js';
import { journeyDay, ownerLevel, pointsSum } from '../logic/journey.js';
import { isMissing } from '../logic/account.js';
import { S } from '../state.js';
import { errText } from '../errors.js';
import { esc, todayISO, store } from '../util.js';

const SOON = '功能準備中';

export function settingsHtml({ pet = null, points = 0, earned = 0, consent = null, contact = null, cosmetics = {}, today = todayISO() }) {
  const { level, toNext, percent } = ownerLevel(earned);
  const name = pet ? esc(pet.name) : '毛孩';
  return shell(`<div class="settings">
    <h1 class="sr-only">個人設定</h1>
    <div class="settings__points">${pointsBadge(points)}</div>
    <header class="settings__head">
      ${petAvatar(pet, 54, cosmetics.frame)}
      <p>新手飼主　Lv.${level}${stickerHtml(cosmetics.sticker)}${pet ? `<br>照顧${name}第 ${journeyDay(pet.adopted_on, today).day} 天` : ''}</p>
    </header>
    <section class="settings__level">
      <p><span>升到 Lv.${level + 1}</span><span>還差 ${toNext} 點</span></p>
      <div class="settings__bar" role="progressbar" aria-label="到下一級的進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div>
    </section>
    <div class="settings__list">
      <a class="settings__row" href="#/records">${name}的檔案與紀錄</a>
      <details class="settings__panel">
        <summary class="settings__row">緊急照顧人</summary>
        <form id="contact-form" novalidate>
          <label class="field"><span>姓名</span><input name="name" maxlength="30" value="${esc(contact?.name ?? '')}"></label>
          <label class="field"><span>電話</span><input name="phone" type="tel" maxlength="30" value="${esc(contact?.phone ?? '')}"></label>
          <p class="form-error" role="alert"></p>
          <button type="submit" class="chip">儲存</button>
        </form>
      </details>
      <details class="settings__panel">
        <summary class="settings__row">我的資料與隱私</summary>
        <div class="settings__body">
          <p class="hint">擔心程度和問卷回答只有你自己看得到；成效統計只用不含身分的平均值。</p>
          <button type="button" class="chip" id="consent" aria-pressed="${consent === true}">${consent === true ? '問卷記錄：開啟' : '問卷記錄：關閉'}</button>
          <button type="button" class="chip" id="export">下載我的資料（JSON）</button>
        </div>
      </details>
      <a class="settings__row" href="#/graduation">看看第 30 天（示意）</a>
      <a class="settings__row" href="#/reminders">提醒設定</a>
    </div>
    <div class="settings__actions">
      <button type="button" id="delete">刪除帳號</button>
      <button type="button" id="signup">新增帳號</button>
      <button type="button" id="logout">登出</button>
    </div>
  </div>`, 'settings');
}

// 讀不到（多半是資料庫還沒更新）就用預設值，畫面照樣打得開
async function soft(load, fallback) {
  try {
    return await load();
  } catch (err) {
    console.error(err);
    return fallback;
  }
}

let consent = null; // bind 切換時要知道目前的值

export async function view() {
  if (!S.session) return settingsHtml({ pet: S.pet, points: S.points });
  const cosmetics = loadEquipped(store, S.session.user.id);
  const db = await import('../db.js');
  const [rows, granted, contact] = await Promise.all([
    soft(db.pointsRows, []),
    soft(() => db.getConsent('mood'), null),
    soft(db.getEmergencyContact, null),
  ]);
  consent = granted;
  S.points = pointsSum(rows);
  const earned = pointsSum(rows.filter((r) => r.delta > 0));
  return settingsHtml({ pet: S.pet, points: S.points, earned, consent, contact, cosmetics });
}

function download(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function bind(root) {
  const on = (selector, event, work) => {
    const el = root.querySelector(selector);
    el.addEventListener(event, async (e) => {
      e.preventDefault();
      const button = el.matches('form') ? el.querySelector('[type=submit]') : el;
      button.disabled = true;
      try {
        await work(await import('../db.js'), el);
      } catch (err) {
        console.error(err);
        toast(isMissing(err) ? SOON : errText(err), true);
      }
      button.disabled = false;
    });
  };

  on('#contact-form', 'submit', async (db, form) => {
    const data = new FormData(form);
    const name = String(data.get('name')).trim();
    const phone = String(data.get('phone')).trim();
    const error = form.querySelector('.form-error');
    error.textContent = name && phone ? '' : '姓名和電話都要填';
    if (error.textContent) return;
    await db.saveEmergencyContact({ name, phone });
    toast('存好了');
  });

  on('#consent', 'click', async (db, button) => {
    const next = consent !== true;
    await setMoodConsent(db, next);
    consent = next;
    button.setAttribute('aria-pressed', String(next));
    button.textContent = next ? '問卷記錄：開啟' : '問卷記錄：關閉';
  });

  on('#export', 'click', async (db) => {
    const { exportData } = await import('../logic/account.js');
    const data = { exported_at: new Date().toISOString(), email: S.session.user.email, ...await exportData(db.sb) };
    download(`furever-${todayISO()}.json`, data);
  });

  on('#delete', 'click', async (db) => {
    if (!confirm('要刪除你的資料嗎？寵物檔案、紀錄、提醒、設定和照片都會永久刪除，無法復原。\n\n登入用的 Email 帳號需要由 App 管理者刪除。')) return;
    const { deleteMyData } = await import('../logic/account.js');
    const { id } = S.session.user;
    await deleteMyData(db.sb, id);
    store(`owned:${id}`, null);
    store(`equipped:${id}`, null);
    toastAfterNav('你的寵物、紀錄與設定已刪除。登入用的 Email 帳號需要由 App 管理者刪除。');
    await db.signOut();
  });

  on('#signup', 'click', async (db) => {
    await db.signOut();
    go('#/auth/signup'); // 蓋過登出後自動回登入首頁
  });

  on('#logout', 'click', async (db) => {
    await db.signOut();
    go('#/auth');
  });
}
