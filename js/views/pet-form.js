// 建立檔案：#/pet/new。一個帳號只有一隻寵物
import { shell, go, toast, toastAfterNav } from '../ui.js';
import { COMMITMENTS } from '../content.js';
import { validatePet, birthdayFromAge, createProfile, fitWithin } from '../logic/pet.js';
import { errText } from '../errors.js';
import { S, setPets } from '../state.js';
import { todayISO } from '../util.js';

const CAMERA = `<svg class="petform__camera" aria-hidden="true" viewBox="0 0 78 60" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M9 12h13l8-9h18l8 9h13a6 6 0 0 1 6 6v33a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6z"/><ellipse cx="39" cy="33" rx="13" ry="12"/></svg>`;

const field = (label, name, attrs) =>
  `<label class="petform__field"><span>${label}</span><input name="${name}" ${attrs}></label>`;

const form = () => `<form class="petform" id="pet-form" novalidate>
  <h1>建立檔案</h1>
  <label class="petform__photo">
    <span class="petform__circle">${CAMERA}<img id="preview" alt="你選的照片" hidden></span>
    <span>照片</span>
    <input class="sr-only" type="file" name="photo" accept="image/*">
  </label>
  ${field('寵物名稱', 'name', 'class="petform__name" type="text" maxlength="30" autocomplete="off"')}
  <div class="petform__species" role="group" aria-label="貓或狗">
    <button type="button" data-species="cat" aria-pressed="false">貓</button>
    <button type="button" data-species="dog" aria-pressed="false">狗</button>
  </div>
  ${field('它今年幾歲', 'age', 'type="text" inputmode="decimal" autocomplete="off"')}
  ${field('體重', 'weight', 'type="text" inputmode="decimal" autocomplete="off"')}
  ${field('到家日期', 'adopted_on', `type="date" value="${todayISO()}"`)}
  <fieldset class="petform__contact">
    <legend>緊急照顧人（姓名、電話）<small>選填</small></legend>
    <input name="contact_name" type="text" maxlength="30" aria-label="緊急照顧人姓名" placeholder="姓名" autocomplete="off">
    <input name="contact_phone" type="tel" maxlength="30" aria-label="緊急照顧人電話" placeholder="電話" autocomplete="off">
  </fieldset>
  <div class="petform__foot">
    ${COMMITMENTS.map((label, i) => `<label class="petform__commit"><input type="checkbox" name="commit${i}"><span>${label}</span></label>`).join('')}
    <p class="form-error" id="pet-error" role="alert"></p>
    <button class="btn btn--primary" type="submit">迎接他</button>
  </div>
</form>`;

// 上傳前縮成最多 512px 的 JPEG
async function downscale(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const [width, height] = fitWithin(bitmap.width, bitmap.height, 512);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; // 透明背景轉 JPEG 會變黑
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('toBlob'))), 'image/jpeg', 0.85));
}

const allowed = (arg) => arg === 'new' && !S.pets.length;

export async function view(arg) {
  return shell(allowed(arg) ? form() : '', null, { bleed: true });
}

export function bind(root, arg) {
  const el = root.querySelector('#pet-form');
  if (!el) return location.replace('#/home');

  let species = '';
  const buttons = el.querySelectorAll('[data-species]');
  buttons.forEach((b) => b.addEventListener('click', () => {
    species = b.dataset.species;
    buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === b)));
  }));

  // 先在畫面上預覽，按「迎接他」才上傳
  el.elements.photo.addEventListener('change', () => {
    const [file] = el.elements.photo.files;
    const img = el.querySelector('#preview');
    if (img.src) URL.revokeObjectURL(img.src);
    img.hidden = !file;
    if (file) img.src = URL.createObjectURL(file);
    else img.removeAttribute('src');
  });

  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(el));
    const input = { ...data, species, commitments: COMMITMENTS.map((_, i) => el.elements[`commit${i}`].checked) };
    const message = el.querySelector('#pet-error');
    message.textContent = validatePet(input) ?? '';
    if (message.textContent) return;

    const button = el.querySelector('[type=submit]');
    button.disabled = true;
    try {
      const db = await import('../db.js');
      const pets = await db.listPets(); // 可能已經在別的裝置建過了
      if (pets.length) {
        setPets(pets);
        return go('#/home');
      }
      const [file] = el.elements.photo.files;
      const name = data.contact_name.trim();
      const { pet, photoFailed } = await createProfile(db, {
        pet: {
          name: data.name.trim(),
          species,
          birthday: birthdayFromAge(data.age, todayISO()),
          weight_kg: data.weight.trim() ? Math.round(Number(data.weight) * 10) / 10 : null,
          adopted_on: data.adopted_on,
        },
        items: COMMITMENTS,
        contact: name ? { name, phone: data.contact_phone.trim() } : null,
        photo: file && (() => downscale(file)),
      });
      setPets([pet], pet.id);
      if (photoFailed) toastAfterNav('照片稍後再試', true);
      go('#/start');
    } catch (err) {
      console.error(err);
      message.textContent = errText(err);
      toast('建立檔案沒有成功，請再試一次', true);
      button.disabled = false;
    }
  });
}
