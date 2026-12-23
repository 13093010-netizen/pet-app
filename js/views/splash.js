// 啟動畫面：彗星形的粉紅色塊、橄欖色貓頭、FurEver 字樣
import { shell } from '../ui.js';

const LOGO = `<svg class="splash__logo" aria-hidden="true" viewBox="95 300 212 175">
  <g style="fill:var(--pink-100);stroke:var(--pink-100)" stroke-linejoin="round">
    <path d="M110 382L158 378L194 361L278 312Q295 303 297 320L237 418C240 450 214 468 183 468C153 468 134 447 128 425L106 395Q99 383 110 382Z" stroke-width="6"/>
  </g>
  <g style="fill:var(--olive-300);stroke:var(--olive-300)" stroke-linejoin="round" stroke-linecap="round">
    <circle cx="184" cy="418" r="34" stroke="none"/>
    <path d="M134 387Q128 392 134 403L154 420L190 390Z" stroke-width="8"/>
    <path d="M205 395L233 373" fill="none" stroke-width="25"/>
  </g>
  <g style="fill:var(--pink-100)">
    <ellipse cx="167" cy="394" rx="5" ry="7" transform="rotate(40 167 394)"/>
    <ellipse cx="200" cy="394" rx="5" ry="7" transform="rotate(-40 200 394)"/>
    <ellipse cx="232" cy="365" rx="5" ry="3.5"/>
  </g>
  <path d="M130 398l11 3M147 407l3 17M153 406l8 14M156 404l11 7" fill="none" style="stroke:var(--pink-100)" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

// FurEver 字樣，F、E 是粉紅色。登入頁也用
export const wordmark = () => [...'FurEver'].map((c) => `<span class="${/[FE]/.test(c) ? 'splash__cap' : ''}" aria-hidden="true">${c}</span>`).join('');

export async function view() {
  const word = wordmark();
  return shell(`<div class="splash">
    ${LOGO}
    <h1 class="splash__word" aria-label="FurEver">${word}</h1>
    <p class="splash__sub">毛孩安心指南</p>
  </div>`, null, { bleed: true });
}
