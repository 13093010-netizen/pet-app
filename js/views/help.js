// advice-screen
// 求助：#/help 首頁、#/help/ask/<分類> 追問、#/help/cost 就醫費用、#/help/result 結果卡
import { shell, topbar, disclaimer, toast, go } from '../ui.js';
import { COST_GROUPS, COST_SOURCES, COST_ASOF } from '../content.js';
import { followupsFor, ruleCheck } from '../logic/followup.js';
import { buildCard, LIGHTS } from '../logic/result.js';
import { EMERGENCY, emergencyResult, detectEmergency } from '../logic/emergency.js';
import { COST_NOTE } from '../logic/safety.js';
import { aiTriage } from '../logic/ai-client.js';
import { ageMonths } from '../rules.js';
import { S } from '../state.js';
import { esc, todayISO, addDays, daysBetween, toISO, fmtDate } from '../util.js';
import { errText } from '../errors.js';
import * as result from './result.js';

const CATEGORIES = ['吃飯', '生病', '行為', '其他'];
const AI_BUDGET_MS = 8000;

const flow = { description: '' };

const speech = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

const art = (body) => `<svg class="tile__art" aria-hidden="true" viewBox="0 0 92 56">${body}</svg>`;
const ART = {
  吃飯: art('<g style="fill:var(--brown)"><circle cx="28" cy="24" r="9"/><circle cx="40" cy="17" r="11"/><circle cx="54" cy="19" r="10"/><circle cx="65" cy="25" r="8"/><rect x="24" y="22" width="44" height="10"/></g><path d="M16 30h60l12 24H4z" style="fill:var(--cream)"/><path d="M15 28h62v6H15zM2 52h88v4H2z" style="fill:var(--pink-400)"/>'),
  生病: art('<g transform="rotate(-35 46 28)" style="fill:var(--cream);stroke:var(--pink-400);stroke-width:2"><path d="M46 0v10" fill="none"/><rect x="39" y="10" width="14" height="32" rx="2"/><path d="M34 42h24M46 42v11M38 53h16M39 20h6M39 27h6M39 34h6" fill="none"/></g>'),
  行為: art('<path d="M46 4C30 4 20 14 20 26c0 8 5 15 12 18l-4 10 12-7h6c16 0 26-10 26-21S62 4 46 4z" style="fill:var(--cream)"/><path d="M40 21q0-6 6-6t6 6q0 4-5 6-1 1-1 4" fill="none" style="stroke:var(--olive-300)" stroke-width="4.5" stroke-linecap="round"/><circle cx="46" cy="38" r="2.8" style="fill:var(--olive-300)"/>'),
  就醫費用: art('<path d="M37 0h18v19h19v18H55v19H37V37H18V19h19z" style="fill:var(--cream)"/>'),
};
const MIC = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="2" width="7" height="12" rx="3.5"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"/></svg>';
const BOOK = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>';

function home() {
  const typing = `<form class="help__type" id="type"${speech() ? ' hidden' : ''}>
      <textarea name="text" rows="3" maxlength="500" aria-label="描述狀況" placeholder="用幾句話描述牠的狀況"></textarea>
      <button type="submit" class="btn btn--primary">送出</button>
    </form>`;
  const voice = speech()
    ? `<button type="button" class="mic" id="mic" aria-label="點一下說話" aria-pressed="false">${MIC}</button>
      <p class="help__cap" id="mic-cap" aria-live="polite">點一下說話，或選常見問題</p>
      <button type="button" class="help__link" id="use-typing">用打字的</button>`
    : '';
  const tile = (name) => `<a class="tile" href="${name === '就醫費用' ? '#/help/cost' : `#/help/ask/${name}`}"><b>${name}</b>${ART[name]}</a>`;
  return `<div class="help" id="help-home">
    <h1 class="sr-only">求助</h1>
    <h2 class="help__title">有什麼想問的？</h2>
    ${voice}${typing}
    <button type="button" class="help__sos" id="sos" aria-expanded="false" aria-controls="sos-list">緊急狀況</button>
    <div class="help__sos-list" id="sos-list" hidden>${EMERGENCY.map((e) =>
      `<button type="button" class="chip" data-sos="${e.key}">${e.label}</button>`).join('')}</div>
    <h2 class="help__title">常見問題</h2>
    <div class="help__tiles">${['吃飯', '生病', '行為', '就醫費用'].map(tile).join('')}</div>
    <button type="button" class="help__history" id="history" aria-expanded="false" aria-controls="history-list">之前的建議 ${BOOK}</button>
    <div id="history-list" hidden></div>
    <a class="help__link" href="#/struggle">我有點撐不下去了</a>
  </div>
  ${speech() ? LISTEN : ''}`;
}

// 求助・聆聽中.png
const WAVE = [6, 14, 22, 30, 18, 34, 24, 12, 20, 8].map((h, i) => `<i style="height:${h}px;animation-delay:${i * 90}ms"></i>`).join('');
const LISTEN = `<div class="listen" id="listen" hidden>
    <span class="listen__chip">錄音中</span>
    <h2 class="listen__title">正在聆聽⋯</h2>
    <p class="listen__sub">請說出你想問的問題</p>
    <div class="mic mic--on" aria-hidden="true">${MIC}</div>
    <div class="listen__wave" aria-hidden="true">${WAVE}</div>
    <p class="listen__sub" id="listen-cap" aria-live="polite">說完後，點下方按鈕查看結果</p>
    <button type="button" class="btn btn--primary" id="listen-done">說完了</button>
    <button type="button" class="btn btn--outline" id="listen-cancel">取消</button>
  </div>`;

// 求助・語音結果.png。紅燈不會到這裡，直接開紅燈卡
function voicePage(data) {
  const { card } = data;
  const light = LIGHTS[card.level];
  const vet = card.seeVetIf.length ? `<p>若${card.seeVetIf.map(esc).join('、')}，請聯絡獸醫。</p>` : '';
  return `<div class="voice">
    <p class="voice__kicker">語音求助</p>
    <h1 class="voice__title">語音辨識結果</h1>
    <p class="voice__sub">以下是辨識到的問題與照護建議。</p>
    <section class="voice__said"><h2>你剛才說</h2><p>「${esc(data.description)}」</p></section>
    <section class="voice__advice">
      <h2>照護建議</h2>
      <p class="voice__light"><b class="light light--${card.level}">${light.word}</b>${light.title}</p>
      ${card.todo.map((t) => `<p>${esc(t)}</p>`).join('')}
      ${vet}
    </section>
    ${disclaimer()}
    <button type="button" class="btn btn--primary" id="again">再說一次</button>
    <a class="btn btn--outline" href="#/help">回到求助</a>
    <button type="button" class="help__link" id="full">看完整建議卡</button>
  </div>`;
}

function ask(category) {
  const questions = followupsFor(category, S.pet).map((f) => `<fieldset class="ask__q">
      <legend>${f.q}</legend>
      ${f.opts.map(([value, label]) => `<label class="quiz__opt"><input type="radio" name="${f.key}" value="${value}"><span>${label}</span></label>`).join('')}
    </fieldset>`).join('');
  return `${topbar(category === '其他' ? '再多告訴我一點' : category, '#/help')}
    <form class="ask" id="ask" novalidate>
      ${questions}
      <label class="field">想補充的狀況（可不填）<textarea name="description" rows="3" maxlength="500">${esc(flow.description)}</textarea></label>
      <button type="submit" class="btn btn--primary">看建議</button>
    </form>`;
}

const money = (n) => n.toLocaleString('en-US');

function cost() {
  const groups = COST_GROUPS.map((g) => `<section class="card"><h2 class="card-title">${g.group}</h2>
    <ul class="cost">${g.items.map((i) => `<li><span>${i.name}${i.unit ? `（每${i.unit}）` : ''}${i.note ? `<small>${i.note}</small>` : ''}</span><b>${money(i.min)}–${money(i.max)}</b></li>`).join('')}</ul>
  </section>`).join('');
  return `${topbar('就醫費用', '#/help')}
    <p><b>${COST_NOTE}</b></p>
    <p class="hint">新台幣參考區間，整理時間 ${COST_ASOF}。</p>
    ${groups}
    <section class="card"><h2 class="card-title">資料來源</h2>
      <ul class="cost__sources">${COST_SOURCES.map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${s.name}</a></li>`).join('')}</ul>
    </section>
    ${disclaimer()}`;
}

const current = () => (flow.result && flow.result.petId === S.pet?.id ? flow.result : null);
const currentVoice = () => (flow.voice && flow.voice.petId === S.pet?.id ? flow.voice : null);

export async function view(arg) {
  const [page, category] = String(arg ?? '').split('/');
  if (page === 'ask' && CATEGORIES.includes(category)) return shell(ask(category), 'help');
  if (page === 'cost') return shell(cost(), 'help');
  if (page === 'result') return shell(current() ? result.cardHtml(current(), S.pet) : '', 'help');
  if (page === 'voice') return shell(currentVoice() ? voicePage(currentVoice()) : '', 'help');
  return shell(home(), 'help');
}

// 超過時限或失敗就當沒有紀錄，不擋住求助
function recentLogs(today, ms) {
  if (!S.pet) return Promise.resolve([]);
  const load = import('../db.js')
    .then((db) => db.listLogs(S.pet.id, addDays(today, -7)))
    .catch((err) => { console.error(err); return []; });
  return Promise.race([load, new Promise((done) => setTimeout(() => done([]), ms))]);
}

const labelAnswers = (category, answers) => followupsFor(category, S.pet)
  .map((f) => ({ q: f.q, a: f.opts.find(([v]) => v === answers[f.key])?.[1] }))
  .filter(({ a }) => a);

const emergencyData = (key, description, answers = []) => ({
  petId: S.pet?.id, card: emergencyResult(key, S.pet?.species), category: '緊急狀況', description,
  answers, symptoms: [], duration: 'today', logs: [],
});

// 描述或選到的答案是緊急狀況就回傳紅燈資料。不讀資料、不問 AI
function findEmergency(category, answers, description) {
  const labelled = labelAnswers(category, answers);
  const key = [description, ...labelled.map(({ a }) => a)].map(detectEmergency).find(Boolean);
  return key ? emergencyData(key, description, labelled) : null;
}

function showResult(data) {
  flow.result = data;
  flow.description = '';
  go('#/help/result');
}

// 聊天裡打到緊急狀況時，打開同一張紅燈卡
export function openEmergency(key, description) {
  showResult(emergencyData(key, description));
}

export async function assess(category, answers, description, { triageAi = aiTriage } = {}) {
  const emergency = findEmergency(category, answers, description);
  if (emergency) return emergency;
  const started = Date.now();
  const today = todayISO();
  const pet = S.pet;
  const logs = await recentLogs(today, 3000);
  const rule = ruleCheck({ category, answers, description, pet, logs, today });
  const labelled = labelAnswers(category, answers);
  const ai = await triageAi({
    category,
    description,
    answers: labelled,
    ruleLevel: rule.ruleLevel,
    logs: logs.slice(0, 7).map(({ log_date, food_g, water_ml, urine_count, stool, energy, note }) =>
      ({ log_date, food_g, water_ml, urine_count, stool, energy, note: note?.slice(0, 100) })),
    pet: pet ? { species: pet.species, ageMonths: ageMonths(pet.birthday, today), weight_kg: pet.weight_kg } : null,
    daysHome: pet?.adopted_on ? Math.max(1, daysBetween(pet.adopted_on, today) + 1) : null,
  }, { token: S.session?.access_token, timeoutMs: Math.max(1000, AI_BUDGET_MS - (Date.now() - started)) });
  return {
    petId: pet?.id,
    card: buildCard({ ...rule, ai }),
    category,
    description,
    answers: labelled,
    symptoms: rule.symptoms,
    duration: rule.duration,
    logs,
  };
}

function bindAsk(root, category) {
  const form = root.querySelector('#ask');
  const chosen = () => Object.fromEntries([...form.querySelectorAll('input:checked')].map((i) => [i.name, i.value]));
  // 選到緊急的答案，不等其他題
  form.addEventListener('change', (e) => {
    if (e.target.type !== 'radio') return;
    const emergency = findEmergency(category, chosen(), '');
    if (emergency) showResult({ ...emergency, description: form.elements.description.value.trim() });
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const answers = chosen();
    const description = form.elements.description.value.trim();
    // 先看緊急狀況，沒答完也一樣
    const emergency = findEmergency(category, answers, description);
    if (emergency) return showResult(emergency);
    if (followupsFor(category, S.pet).some((f) => !(f.key in answers))) return toast('每一題都選一個答案');
    const from = location.hash;
    root.querySelector('main').innerHTML = '<div class="center-fill"><div class="ask__wait" role="status"><div class="spinner"></div><p>正在整理建議…</p></div></div>';
    window.scrollTo(0, 0);
    const done = await assess(category, answers, description);
    if (location.hash !== from) return; // 等待時已經換到別的畫面
    showResult(done);
  });
}

async function showHistory(box) {
  if (!S.pet) {
    box.innerHTML = '<p class="hint">建立寵物檔案後，這裡會列出之前的建議。</p>';
    return;
  }
  box.innerHTML = '<p class="hint">讀取中…</p>';
  try {
    const db = await import('../db.js');
    const rows = await db.listChecks(S.pet.id, 5);
    const levels = Object.keys(LIGHTS);
    box.innerHTML = rows.length
      ? `<ul class="help__past">${rows.map((r) => {
        const light = LIGHTS[levels[r.level]];
        return `<li><b class="light light--${levels[r.level]}">${light.word}</b><span>${fmtDate(toISO(new Date(r.created_at)))}　${esc(r.symptoms.join('、'))}</span></li>`;
      }).join('')}</ul>`
      : '<p class="hint">還沒有之前的建議。</p>';
  } catch (err) {
    console.error(err);
    box.innerHTML = `<p class="form-error">${esc(errText(err))}</p>`;
  }
}

function describe(text) {
  const emergency = findEmergency('其他', {}, text);
  if (emergency) return showResult(emergency);
  flow.description = text.slice(0, 500);
  go('#/help/ask/其他');
}

// 說的話：緊急就開紅燈卡；其他先照規則和 AI 整理，紅燈開結果卡，其他開語音結果
async function heard(root, text) {
  const emergency = findEmergency('其他', {}, text);
  if (emergency) return showResult(emergency);
  const from = location.hash;
  root.querySelector('main').innerHTML = '<div class="center-fill"><div class="ask__wait" role="status"><div class="spinner"></div><p>正在整理建議…</p></div></div>';
  window.scrollTo(0, 0);
  const done = await assess('其他', {}, text.slice(0, 500));
  if (location.hash !== from) return;
  if (done.card.level === 'red') return showResult(done);
  flow.voice = done;
  go('#/help/voice');
}

function bindMic(root) {
  const mic = root.querySelector('#mic');
  const cap = root.querySelector('#mic-cap');
  const typing = root.querySelector('#type');
  const homeBox = root.querySelector('#help-home');
  const panel = root.querySelector('#listen');
  const showTyping = () => { typing.hidden = false; typing.elements.text.focus(); };
  root.querySelector('#use-typing').addEventListener('click', showTyping);
  let listening;
  let said = '';
  let cancelled = false;
  const show = (on) => {
    homeBox.hidden = on;
    panel.hidden = !on;
    mic.setAttribute('aria-pressed', String(on));
    window.scrollTo(0, 0);
  };
  const start = () => {
    const Recognition = speech();
    const rec = new Recognition();
    rec.lang = 'zh-TW';
    rec.interimResults = false;
    rec.continuous = true; // 等使用者按「說完了」
    said = '';
    cancelled = false;
    rec.onresult = (e) => {
      said = Array.from(e.results, (r) => r[0].transcript).join('').trim();
    };
    rec.onerror = (e) => {
      if (cancelled || e.error === 'aborted') return;
      listening = undefined;
      show(false);
      cap.textContent = '聽不清楚或無法使用麥克風，可以改用打字';
      showTyping();
    };
    rec.onend = () => {
      const wasListening = listening;
      listening = undefined;
      // 換了畫面之後才辨識完，就不再跳走
      if (cancelled || !wasListening || !mic.isConnected) return;
      if (said) return heard(root, said);
      show(false);
      cap.textContent = '沒有聽到聲音，可以再試一次或改用打字';
    };
    try {
      rec.start();
    } catch (err) {
      console.error(err);
      return showTyping();
    }
    listening = rec;
    show(true);
  };
  mic.addEventListener('click', () => (listening ? listening.stop() : start()));
  root.querySelector('#listen-done').addEventListener('click', () => listening?.stop());
  root.querySelector('#listen-cancel').addEventListener('click', () => {
    cancelled = true;
    listening?.abort();
    listening = undefined;
    show(false);
  });
  if (flow.listenNow) {
    flow.listenNow = false;
    start();
  }
}

function bindVoice(root) {
  const data = currentVoice();
  if (!data) return location.replace('#/help');
  root.querySelector('#again').addEventListener('click', () => {
    flow.listenNow = Boolean(speech());
    go('#/help');
  });
  root.querySelector('#full').addEventListener('click', () => showResult(data));
}

function bindHome(root) {
  flow.description = '';
  const toggle = (button, box) => {
    box.hidden = !box.hidden;
    button.setAttribute('aria-expanded', String(!box.hidden));
    return !box.hidden;
  };
  const sos = root.querySelector('#sos');
  sos.addEventListener('click', () => toggle(sos, root.querySelector('#sos-list')));
  // 緊急狀況：不讀資料、不問 AI、不連網
  root.querySelectorAll('[data-sos]').forEach((button) => button.addEventListener('click', () => {
    const { key, label } = EMERGENCY.find((e) => e.key === button.dataset.sos);
    showResult(emergencyData(key, label));
  }));
  const history = root.querySelector('#history');
  history.addEventListener('click', () => {
    const box = root.querySelector('#history-list');
    if (toggle(history, box)) showHistory(box);
  });
  root.querySelector('#type').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = e.target.elements.text.value.trim();
    if (!text) return toast('先寫一點牠的狀況');
    describe(text);
  });
  if (root.querySelector('#mic')) bindMic(root);
}

export function bind(root, arg) {
  const [page, category] = String(arg ?? '').split('/');
  if (page === 'ask' && CATEGORIES.includes(category)) return bindAsk(root, category);
  if (page === 'cost') return;
  if (page === 'result') return current() ? result.bindCard(root, current()) : location.replace('#/help');
  if (page === 'voice') return bindVoice(root);
  bindHome(root);
}
