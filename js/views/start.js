// 開始畫面：「你和{name}的相遇 從今天開始」
import { shell, go, toast, toastAfterNav } from '../ui.js';
import { changePetPhoto } from '../logic/photo.js';
import { ICONS } from '../icons.js';
import { S, setPets } from '../state.js';
import { esc } from '../util.js';

const CAT = `<svg class="start__cat" aria-hidden="true" viewBox="0 0 225 216">
  <g style="fill:var(--orange)">
    <path d="M0 216V118Q0 109 9 109Q18 109 19 118L22 216Z"/>
    <path d="M41 216L46 107L63 80Q66 75 69 80L87 107H127L144 80Q147 75 150 80L168 107L173 216Z"/>
  </g>
  <g style="fill:var(--brown)">
    <path d="M55 106L66 90L78 107ZM136 107L148 91L159 108Z"/>
    <path d="M95 166H123L109 185Z"/>
  </g>
  <path d="M109 184V196M96 196Q102 202 109 196Q116 202 123 196" fill="none" style="stroke:var(--brown)" stroke-width="3" stroke-linecap="round"/>
  <g style="fill:var(--white)"><circle cx="83" cy="148" r="18"/><circle cx="134" cy="148" r="18"/></g>
  <g style="fill:var(--ink)"><circle cx="83" cy="148" r="11"/><circle cx="134" cy="148" r="11"/></g>
</svg>`;

const longDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y} 年 ${m} 月 ${d} 日`;
};

export async function view() {
  const pet = S.pet;
  const body = pet
    ? `<h1 class="start__title">你和${esc(pet.name)}的相遇<br>從今天開始</h1>
       ${pet.adopted_on ? `<p class="start__date">${longDate(pet.adopted_on)}</p>` : ''}
       <a class="btn btn--primary start__go" href="#/home">開始</a>`
    : `<h1 class="start__title">還沒有毛孩的檔案</h1>
       <p class="start__note">先花幾分鐘，看看自己準備好了沒。</p>
       <a class="btn btn--primary start__go" href="#/assess/1">做準備度評估</a>`;
  return shell(`<div class="start">
    <a class="start__back" href="${pet ? '#/home' : '#/pet/new'}" aria-label="返回">${ICONS.enter}</a>
    <div class="start__frame">
      <div class="start__photo">${pet?.photo_url ? `<img src="${esc(pet.photo_url)}" alt="${esc(pet.name)}的照片">` : CAT}</div>
      ${pet ? `<label class="start__change">換照片<input class="sr-only" id="photo" type="file" accept="image/*"></label>` : ''}
    </div>
    ${body}
  </div>`, null, { bleed: true });
}

export function bind(root) {
  const input = root.querySelector('#photo');
  input?.addEventListener('change', async () => {
    const [file] = input.files;
    if (!file) return;
    input.disabled = true;
    toast('照片上傳中');
    try {
      const db = await import('../db.js');
      const pet = await changePetPhoto(db, S.pet, file);
      setPets(S.pets.map((p) => (p.id === pet.id ? pet : p)), pet.id);
      if (location.hash !== '#/start') return toast('照片換好了');
      toastAfterNav('照片換好了');
      go('#/start');
    } catch (err) {
      console.error(err);
      toast('照片稍後再試', true);
      input.value = '';
      input.disabled = false;
    }
  });
}
