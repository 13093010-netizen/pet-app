// advice-screen
// 求助結果卡
import { topbar, disclaimer, toast, go } from '../ui.js';
import { LIGHTS, HOSPITAL_URL, doctorSummary } from '../logic/result.js';
import { S } from '../state.js';
import { rememberCard } from './chat.js';
import { appendCheckToLog } from '../logic/observe.js';
import { esc, todayISO } from '../util.js';
import { errText } from '../errors.js';

const list = (title, items) => (items.length
  ? `<section class="card"><h2 class="card-title">${title}</h2><ul class="bullets">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>`
  : '');

const hospital = (cls, label) => `<a class="${cls}" href="${HOSPITAL_URL}" target="_blank" rel="noopener">${label}</a>`;

function exits(level, pet) {
  if (level === 'red') return hospital('btn btn--danger', '24 小時醫院');
  if (level === 'green') return hospital('card__link', '找附近的 24 小時動物醫院');
  const call = pet?.hospital_phone
    ? `<a class="btn btn--primary" href="tel:${esc(pet.hospital_phone)}">打給醫院</a>`
    : hospital('btn btn--primary', '打給醫院');
  return `${call}<button type="button" class="btn btn--plain" id="summary" aria-expanded="false" aria-controls="summary-box">跟醫生說的重點</button>
    <div class="card" id="summary-box" hidden>
      <textarea class="summary" rows="10" readonly aria-label="跟醫生說的重點"></textarea>
      <button type="button" class="chip" id="copy">複製</button>
    </div>`;
}

export function cardHtml({ card }, pet) {
  const light = LIGHTS[card.level];
  return `${topbar('建議', '#/help')}
    <header class="level level--${card.level}"><h1><span>${light.word}・</span>${light.title}</h1></header>
    ${card.aiNote ? `<p class="hint">${card.aiNote}</p>` : ''}
    ${list('為什麼這樣建議', card.reasons)}
    ${list('現在可以做的事', card.todo)}
    ${list('出現以下情況請就醫', card.seeVetIf)}
    ${exits(card.level, pet)}
    ${disclaimer()}
    <button type="button" class="btn btn--primary" id="save">加入今天的紀錄</button>
    <button type="button" class="btn btn--plain" id="chat">跟 AI 繼續聊</button>`;
}

// 同一張卡只存一次，兩個按鈕共用
function save(data) {
  data.saving ??= (async () => {
    const db = await import('../db.js');
    const { card, category, description, answers, symptoms, duration, petId } = data;
    const words = [category, ...symptoms, ...answers.map((a) => a.a).filter((a) => symptoms.length === 0 && a), description];
    const row = await db.saveCheck({
      pet_id: petId,
      symptoms: [...new Set(words.filter(Boolean))],
      duration,
      level: Object.keys(LIGHTS).indexOf(card.level),
    });
    data.id = row.id;
    return row.id;
  })().catch((err) => {
    data.saving = undefined;
    throw err;
  });
  return data.saving;
}

export function bindCard(root, data) {
  const saveButton = root.querySelector('#save');
  const saved = () => {
    saveButton.disabled = true;
    saveButton.textContent = '已加入紀錄';
  };
  if (data.logged) saved();

  const withCheck = (button, then) => button.addEventListener('click', async () => {
    if (!data.petId) return toast('先建立寵物檔案，才能記下建議', true);
    button.disabled = true;
    try {
      await then(await save(data));
    } catch (err) {
      console.error(err);
      toast(err instanceof RangeError ? '建議已存下來，但今天的備註滿了，放不進去' : errText(err), true);
    }
    if (button !== saveButton || !data.logged) button.disabled = false;
  });
  withCheck(saveButton, async () => {
    const db = await import('../db.js');
    await appendCheckToLog(db, data.petId, data.card, todayISO());
    data.logged = true;
    saved();
    toast('已加入今天的紀錄');
  });
  withCheck(root.querySelector('#chat'), (id) => {
    rememberCard(id, data);
    go(`#/chat/${id}`);
  });

  const summary = root.querySelector('#summary');
  if (!summary) return;
  const box = root.querySelector('#summary-box');
  const text = box.querySelector('textarea');
  text.value = doctorSummary({ pet: S.pet, ...data });
  summary.addEventListener('click', () => {
    box.hidden = !box.hidden;
    summary.setAttribute('aria-expanded', String(!box.hidden));
  });
  box.querySelector('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text.value);
      toast('已複製');
    } catch (err) {
      console.error(err);
      text.select();
      toast('請長按文字複製', true);
    }
  });
}
