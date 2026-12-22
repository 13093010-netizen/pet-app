// advice-screen
// AI 聊天：#/chat/<checkId>。只能從結果卡進來，對話只放在記憶體，不存檔
import { shell, topbar, disclaimer } from '../ui.js';
import { LIGHTS } from '../logic/result.js';
import { chatReply, buildChatContext, chatMessages } from '../logic/chat.js';
import { aiChat } from '../logic/ai-client.js';
import { detectEmergency } from '../logic/emergency.js';
import { S } from '../state.js';
import { esc } from '../util.js';

let talk = null; // { id, petId, card, bubbles, history, busy, closed }

// 結果卡按「跟 AI 繼續聊」時呼叫。同一張卡再進來，對話還在
export function rememberCard(id, { petId, card }) {
  if (talk?.id !== String(id)) talk = { id: String(id), petId, card, bubbles: [], history: [], busy: false, closed: false };
}

// 重新整理後卡片不在了，或已經換寵物，就回求助
const current = (id) => (id && talk?.id === id && talk.petId === S.pet?.id ? talk : null);

export const bubble = ({ role, text, emergency }, i) => `<li class="chat__msg chat__msg--${role}">${esc(text)}${
  emergency ? `<button type="button" class="btn btn--danger chat__sos" data-emergency="${i}">看緊急處理方式</button>` : ''}</li>`;
const waiting = '<li class="chat__msg chat__msg--ai">正在回覆…</li>';

const logHtml = (t) => t.bubbles.map(bubble).join('') + (t.busy ? waiting : '');

export async function view(id) {
  const t = current(id);
  if (!t) return shell('', 'help');
  const { level, title, reasons } = t.card;
  const off = t.closed ? ' disabled' : '';
  return shell(`${topbar('跟 AI 繼續聊', '#/help/result')}
    <section class="card" aria-label="這次的建議">
      <h2 class="card-title"><b class="light light--${level}">${LIGHTS[level].word}</b> ${title}</h2>
      ${reasons.length ? `<ul class="bullets">${reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
    </section>
    <ul class="chat__log" aria-live="polite">${logHtml(t)}</ul>
    <div class="chat__dock">
      ${disclaimer()}
      <form class="chat__form" id="chat-form">
        <input name="text" maxlength="500" autocomplete="off" enterkeyhint="send" aria-label="想問的問題" placeholder="想問什麼？"${off}>
        <button type="submit" class="btn btn--primary"${off || (t.busy ? ' disabled' : '')}>送出</button>
      </form>
    </div>`, 'help');
}

// 畫面可能已經重畫過，每次都重新找元素
function refresh(t) {
  if (current(t.id) !== t || !location.hash.startsWith(`#/chat/${t.id}`)) return;
  const log = document.querySelector('.chat__log');
  const form = document.getElementById('chat-form');
  if (!log || !form) return;
  log.innerHTML = logHtml(t);
  form.elements.text.disabled = t.closed;
  form.querySelector('button').disabled = t.closed || t.busy;
  window.scrollTo(0, document.documentElement.scrollHeight); // 最新的泡泡露在固定區塊上方
}

// 這句話要回什麼。緊急狀況直接請飼主就醫，不問 AI
export async function respond(t, question, { chatAi = aiChat } = {}) {
  const emergency = detectEmergency(question);
  if (emergency) return { role: 'ai', text: '這聽起來是緊急狀況，請立刻就醫。', emergency, question };
  const messages = chatMessages(buildChatContext(t.card, S.pet), t.history, question);
  const result = await chatAi(messages, { token: S.session?.access_token });
  if (result?.quotaExceeded) t.closed = true;
  // 只有真的答到的問答才帶給下一次
  if (result?.text) t.history.push({ role: 'user', content: question }, { role: 'assistant', content: result.text });
  return chatReply(result, S.pet?.name);
}

async function send(t, question) {
  t.busy = true;
  t.bubbles.push({ role: 'user', text: question });
  refresh(t);
  const reply = await respond(t, question);
  t.busy = false;
  t.bubbles.push(reply);
  refresh(t);
}

export function bind(root, id) {
  const t = current(id);
  if (!t) return location.replace('#/help');
  // 泡泡會重畫，事件掛在外層的清單
  root.querySelector('.chat__log').addEventListener('click', async (e) => {
    const button = e.target.closest('[data-emergency]');
    if (!button) return;
    const { emergency, question } = t.bubbles[button.dataset.emergency];
    const { openEmergency } = await import('./help.js');
    openEmergency(emergency, question);
  });
  root.querySelector('#chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.elements.text;
    const question = input.value.trim();
    if (!question || t.busy || t.closed) return;
    input.value = '';
    send(t, question);
  });
}
