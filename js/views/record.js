// 紀錄（紀錄.png）：今日量紀錄的底部面板。#/record/urine|food|water|weight
import { shell, toast, toastAfterNav, go } from '../ui.js';
import { S, setPets } from '../state.js';
import { FIELDS, LEVELS, levelAmount, parseAmount, buildPatch, noteWithWeight } from '../logic/observe.js';
import { baseline } from '../rules.js';
import { errText } from '../errors.js';
import { esc, todayISO, addDays } from '../util.js';

export function recordHtml(key) {
  const field = FIELDS[key];
  const units = Object.keys(field.units);
  return shell(`<div class="sheet-page">
    <a class="sheet-page__out" href="#/home" aria-label="關閉"></a>
    <section class="sheet">
      <header class="sheet__head"><h1>今日量紀錄</h1><p>${field.label}</p></header>
      <form class="sheet__body" novalidate>
        ${field.level ? `<div class="sheet__levels" role="group" aria-label="大約的量">${LEVELS.map(([k, label]) =>
          `<button type="button" data-level="${k}" aria-pressed="false">${label}</button>`).join('')}</div>` : ''}
        <label class="sheet__label" for="amount">詳細數量</label>
        <div class="sheet__row">
          <div class="sheet__input"><input id="amount" name="amount" type="number" inputmode="decimal" min="0" step="any"><span id="unit-now">${units[0]}</span></div>
          <label class="sheet__unit">單位<select name="unit" aria-label="單位">${units.map((u) => `<option>${u}</option>`).join('')}</select></label>
        </div>
        <p class="form-error" role="alert"></p>
        <button type="submit" class="sheet__save">紀錄</button>
      </form>
    </section>
  </div>`, null, { bleed: true });
}

let usual = null; // 這隻寵物這一項前幾天的平均

export async function view(arg) {
  const key = FIELDS[arg] ? arg : 'food';
  usual = null;
  if (S.pet && S.session && FIELDS[key].amount) {
    try {
      const db = await import('../db.js');
      const today = todayISO();
      usual = baseline(await db.listLogs(S.pet.id, addDays(today, -7)), FIELDS[key].amount, today);
    } catch (err) {
      console.error(err);
    }
  }
  // 面板後面是主頁本身（不是灰色遮罩），只能看、不能按
  let behind = '';
  if (S.pet) {
    try {
      behind = await (await import('./home.js')).view();
    } catch (err) {
      console.error(err);
    }
  }
  return `${behind ? `<div class="sheet-behind" inert aria-hidden="true">${behind}</div>` : ''}${recordHtml(key)}`;
}

async function save(key, level, amount) {
  const db = await import('../db.js');
  const petId = S.pet.id;
  const today = todayISO();
  if (key !== 'weight') return db.saveLog({ pet_id: petId, log_date: today, ...buildPatch(key, level, amount) });
  // 體重歷史寫在當天備註，寵物檔案放最新的一筆
  const log = await db.getLog(petId, today);
  await db.saveLog({ pet_id: petId, log_date: today, note: noteWithWeight(log?.note, amount) });
  const saved = await db.savePet({ id: petId, weight_kg: Math.round(amount * 10) / 10 });
  setPets(S.pets.map((p) => (p.id === petId ? { ...p, ...saved } : p)), petId);
}

export function bind(root, arg) {
  if (!S.pet) return location.replace('#/pet/new');
  const key = FIELDS[arg] ? arg : 'food';
  const form = root.querySelector('form');
  const { amount: input, unit } = form.elements;
  const error = form.querySelector('.form-error');
  let level = null;
  let filled = ''; // 按少中高時幫忙填的數字

  const fill = () => {
    if (input.value !== filled) return; // 自己打的不蓋掉
    // 小便不幫忙填：估出來的次數不能當成有看到
    const n = key === 'urine' ? null : levelAmount(key, level, usual);
    filled = n === null ? '' : String(n / FIELDS[key].units[unit.value]);
    input.value = filled;
  };
  form.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => {
    level = level === button.dataset.level ? null : button.dataset.level;
    form.querySelectorAll('[data-level]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
    fill();
  }));
  unit.addEventListener('change', () => {
    form.querySelector('#unit-now').textContent = unit.value;
    fill();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    let amount;
    try {
      if (input.validity.badInput) throw new RangeError('amount');
      amount = parseAmount(key, input.value, unit.value);
    } catch {
      error.textContent = '數量看起來不太對，請再確認數字和單位';
      return;
    }
    if (amount === null && !level) {
      error.textContent = FIELDS[key].level ? '請點少、中、高，或填詳細數量' : '請填詳細數量';
      return;
    }
    const button = form.querySelector('.sheet__save');
    button.disabled = true;
    try {
      await save(key, level, amount);
      toastAfterNav(`已記下今天的${FIELDS[key].label}`);
      if (history.length > 1) history.back();
      else go('#/home');
    } catch (err) {
      console.error(err);
      if (err instanceof RangeError) toast('今天的備註滿了，體重放不進去', true);
      else toast(errText(err), true);
      button.disabled = false;
    }
  });
}
