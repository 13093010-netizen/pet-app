// 登入、註冊：#/auth、#/auth/login、#/auth/signup
// 欄位的英文字（含 Passord、Remeber me）照設計稿，不要改
import { shell, toast, go } from '../ui.js';
import { ICONS } from '../icons.js';
import { errText } from '../errors.js';
import { esc, store } from '../util.js';
import { REMEMBER_KEY } from '../logic/auth-storage.js';
import { wordmark } from './splash.js';

const SOON = '即將開放';

// 貓狗照片（從設計稿裁出）、碗、骨頭、腳印（登入頁.png）
const DECO = `<svg class="gate__deco" aria-hidden="true" viewBox="0 0 402 874" preserveAspectRatio="xMidYMin slice">
  <clipPath id="gate-cat"><circle cx="322" cy="219" r="128"/></clipPath>
  <clipPath id="gate-dog"><circle cx="84" cy="499" r="165"/></clipPath>
  <image href="img/landing-cat.jpg" x="192" y="89" width="260" height="260" clip-path="url(#gate-cat)"/>
  <image href="img/landing-dog.jpg" x="-83" y="332" width="334" height="334" clip-path="url(#gate-dog)"/>
  <g transform="translate(-155 57) scale(.73)">
    <g style="fill:var(--pink-100);stroke:var(--pink-100)" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
      <path d="M266 120L297 88H365L373 149Z"/>
      <path d="M292 88H296M366 109H367" />
    </g>
    <g style="fill:var(--pink-100)"><circle cx="308" cy="81" r="11"/><circle cx="324" cy="76" r="13"/><circle cx="342" cy="81" r="11"/><circle cx="354" cy="93" r="15"/></g>
  </g>
  <g transform="translate(270 95)">
    <g style="fill:var(--pink-100)"><circle cx="44" cy="406" r="11"/><circle cx="54" cy="420" r="12"/><circle cx="85" cy="377" r="12"/><circle cx="96" cy="391" r="11"/></g>
    <path d="M50 411L90 383" style="stroke:var(--pink-100)" stroke-width="20"/>
  </g>
  <g style="fill:var(--olive-300)" transform="translate(-154 0) scale(.73)">
    <ellipse cx="247" cy="467" rx="14" ry="18" transform="rotate(-20 247 467)"/>
    <ellipse cx="262" cy="423" rx="17" ry="22" transform="rotate(-15 262 423)"/>
    <ellipse cx="298" cy="408" rx="17" ry="22" transform="rotate(-8 298 408)"/>
    <ellipse cx="336" cy="432" rx="14" ry="18" transform="rotate(-10 336 432)"/>
    <circle cx="297" cy="465" r="29"/><circle cx="326" cy="482" r="29"/><circle cx="290" cy="496" r="30"/>
  </g>
</svg>`;

const SOCIAL = {
  facebook: ['Facebook', '<path style="fill:var(--brand-facebook)" d="M14 22v-8h3l.5-4H14V8c0-1.1.4-2 2-2h1.7V2.3C17.3 2.2 16.2 2 15 2c-3 0-5 1.8-5 5v3H7v4h3v8z"/>'],
  apple: ['Apple', '<path style="fill:var(--brand-apple)" d="M16.4 12.6c0-2.4 2-3.6 2.100-3.700-1.100-1.700-2.900-1.900-3.500-1.900-1.500-.2-2.900.9-3.600.9s-1.900-.9-3.200-.8c-1.600 0-3.100 1-4 2.400-1.700 2.9-.4 7.300 1.200 9.700.8 1.200 1.800 2.500 3 2.400 1.200 0 1.700-.8 3.100-.8s1.900.8 3.200.8 2.100-1.200 2.900-2.400c.9-1.300 1.300-2.700 1.300-2.700s-2.500-1-2.500-3.900zM14 5.500c.700-.8 1.100-1.900 1-3-1 0-2.100.6-2.800 1.400-.6.7-1.200 1.800-1 2.900 1.100.1 2.100-.5 2.800-1.3z"/>'],
  google: ['Google', `<path style="fill:var(--brand-google-blue)" d="M22.5 12.3c0-.8-.1-1.500-.2-2.200H12v4.2h5.9a5 5 0 0 1-2.200 3.300v2.700h3.6c2.100-1.900 3.200-4.800 3.200-8z"/>
    <path style="fill:var(--brand-google-green)" d="M12 23c2.900 0 5.4-1 7.300-2.700l-3.6-2.7c-1 .7-2.200 1.1-3.700 1.1-2.900 0-5.300-1.900-6.200-4.500H2.100v2.8A11 11 0 0 0 12 23z"/>
    <path style="fill:var(--brand-google-yellow)" d="M5.8 14.2a6.600 6.600 0 0 1 0-4.400V7H2.100a11 11 0 0 0 0 10z"/>
    <path style="fill:var(--brand-google-red)" d="M12 5.400c1.600 0 3.100.6 4.2 1.600l3.200-3.200A11 11 0 0 0 2.100 7l3.7 2.800c.9-2.600 3.300-4.400 6.200-4.400z"/>`],
};

const field = (label, name, type, autocomplete) =>
  `<label class="auth__field"><span>${label}</span><input name="${name}" type="${type}" autocomplete="${autocomplete}"${type === 'email' ? ' inputmode="email"' : ''} required></label>`;

function form(mode) {
  const isLogin = mode === 'login';
  const password = isLogin ? 'current-password' : 'new-password';
  return `<div class="auth auth--${mode}">
    <header class="auth__head">
      <a class="auth__back" href="#/auth" aria-label="返回">${ICONS.enter}</a>
      ${isLogin ? `<span class="auth__logo" aria-hidden="true">${wordmark()}</span>` : ''}
      <h1>${isLogin ? '登入' : '註冊'}</h1>
    </header>
    <div class="auth__card">
      <form id="auth-form" data-mode="${mode}" novalidate>
        ${field('Email', 'email', 'email', 'email')}
        ${field('Passord', 'password', 'password', password)}
        ${isLogin ? '' : field('Repeat passord', 'repeat', 'password', password)}
        ${isLogin ? `<div class="auth__options">
          <label class="auth__remember"><input type="checkbox" name="remember" checked><span>Remeber me</span></label>
          <button type="button" class="auth__forgot" id="forgot">Forget password</button>
        </div>` : ''}
        <p class="form-error" id="auth-error" role="alert"></p>
        <button class="auth__submit" type="submit">Continue</button>
      </form>
      <div class="auth__divider">or Continue with</div>
      <div class="auth__social">${Object.entries(SOCIAL).map(([id, [name, paths]]) =>
        `<button type="button" data-provider="${id}" aria-label="用 ${name} 繼續"><svg aria-hidden="true" viewBox="0 0 24 24">${paths}</svg></button>`).join('')}</div>
    </div>
  </div>`;
}

export async function view(mode) {
  if (mode === 'login' || mode === 'signup') return shell(form(mode), null, { bleed: true });
  return shell(`<div class="gate">
    ${DECO}
    <h1 class="sr-only">FurEver 毛孩安心指南</h1>
    <a class="btn btn--primary" href="#/auth/login">登入</a>
    <a class="btn btn--primary" href="#/auth/signup">註冊</a>
  </div>`, null, { bleed: true });
}

async function submit(formEl) {
  const mode = formEl.dataset.mode;
  const data = new FormData(formEl);
  const email = String(data.get('email')).trim();
  const password = String(data.get('password'));
  const message = formEl.querySelector('#auth-error');
  message.textContent = '';
  if (!email || password.length < 6) return (message.textContent = '請輸入電子郵件，密碼至少 6 個字元');
  if (mode === 'signup' && password !== data.get('repeat')) return (message.textContent = '兩次輸入的密碼不一樣');

  const button = formEl.querySelector('[type=submit]');
  button.disabled = true;
  try {
    const db = await import('../db.js');
    store(REMEMBER_KEY, mode === 'signup' || data.get('remember') ? '1' : '0');
    if (mode === 'login') await db.signIn(email, password); // 成功後由 app.js 換畫面
    else if (!(await db.signUp(email, password)).session) {
      message.innerHTML = `確認信已寄到 <b>${esc(email)}</b>，點信裡的連結後再回來<a href="#/auth/login">登入</a>。`;
    }
  } catch (err) {
    message.textContent = errText(err);
    button.disabled = false;
  }
}

async function social(provider) {
  const db = await import('../db.js');
  if (!db.signInWithOAuth) return toast(SOON);
  try {
    store(REMEMBER_KEY, '1');
    await db.signInWithOAuth(provider);
  } catch (err) {
    toast(errText(err), true);
  }
}

export function bind(root, mode) {
  const formEl = root.querySelector('#auth-form');
  if (!formEl) return mode ? go('#/auth') : undefined;
  formEl.addEventListener('submit', (e) => { e.preventDefault(); submit(formEl); });
  root.querySelector('#forgot')?.addEventListener('click', () => toast(SOON));
  root.querySelectorAll('[data-provider]').forEach((b) => b.addEventListener('click', () => social(b.dataset.provider)));
}
