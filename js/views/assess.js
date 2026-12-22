// 飼養前準備度評估（不用登入）：#/assess/0 到家了嗎、/1～/8 題目、/worry 擔心程度、/result 結果
// 作答存在 pendingAssessment，重新整理不會不見
import { shell, disclaimer, toast, go } from '../ui.js';
import { ARRIVAL_QUESTION, WORRY_QUESTION } from '../content.js';
import { questionsFor, scoreAssessment, pendingAssessment, carryOver } from '../logic/assess.js';
import { S } from '../state.js';
import { esc, todayISO } from '../util.js';

const TOTAL = questionsFor(false).length;
const START = '#/assess/0';

const draft = () => {
  const data = pendingAssessment.load();
  return { ...data, answers: data?.answers ?? {} };
};

// 網址 → 目前這一步；不該出現的步驟回傳要改去的網址
function stepOf(arg, data) {
  if (arg === undefined || arg === '0') return { step: 0 };
  if (data.arrived === undefined) return { redirect: START };
  if (arg === 'result') return data.done ? { step: 'result' } : { redirect: START };
  if (arg === 'worry') return { step: 'worry' };
  const n = Number(arg);
  return Number.isInteger(n) && n >= 1 && n <= TOTAL ? { step: n } : { redirect: START };
}

// 題目內容：標題、說明、選項 [值, 文字]、目前選的值
function screenOf(step, data) {
  if (step === 0) {
    return {
      q: ARRIVAL_QUESTION.q,
      opts: ARRIVAL_QUESTION.opts.map((label, i) => [i, label]),
      picked: data.arrived === undefined ? undefined : Number(!data.arrived),
      next: '下一題',
    };
  }
  if (step === 'worry') {
    const { q, min, max } = WORRY_QUESTION;
    const word = { [min]: ' 不擔心', [max]: ' 非常擔心' };
    return {
      q,
      opts: Array.from({ length: max - min + 1 }, (_, i) => [min + i, `${min + i}${word[min + i] ?? ''}`]),
      picked: data.worry ?? undefined,
      next: '看評估建議',
    };
  }
  const question = questionsFor(data.arrived)[step - 1];
  return {
    q: question.q,
    help: question.help,
    opts: question.opts.map(([label], i) => [i, label]),
    picked: data.answers[question.key],
    next: step === TOTAL ? '看評估建議' : '下一題',
    progress: step,
  };
}

function quiz(step, data) {
  const s = screenOf(step, data);
  return `<div class="quiz">
    <i class="quiz__blob quiz__blob--pink"></i><i class="quiz__blob quiz__blob--cream"></i><i class="quiz__blob quiz__blob--olive"></i>
    ${s.progress ? `<div class="quiz__progress">
      <span>${s.progress}/${TOTAL}</span>
      <div class="quiz__bar" role="progressbar" aria-label="作答進度" aria-valuemin="0" aria-valuemax="${TOTAL}" aria-valuenow="${s.progress}"><i style="width:${(s.progress / TOTAL) * 100}%"></i></div>
    </div>` : ''}
    <form class="quiz__form" id="quiz" novalidate>
      <div class="quiz__head">
        <h1 id="quiz-q">${s.q}</h1>
        ${s.help ? `<p>${s.help}</p>` : ''}
      </div>
      <div class="quiz__opts" role="radiogroup" aria-labelledby="quiz-q">${s.opts.map(([value, label]) =>
        `<label class="quiz__opt"><input type="radio" name="opt" value="${value}"${s.picked === value ? ' checked' : ''}><span>${label}</span></label>`).join('')}</div>
      <div class="quiz__foot">
        <button type="button" class="quiz__skip" id="skip">先跳過</button>
        <button type="submit" class="btn btn--primary">${s.next}</button>
      </div>
    </form>
  </div>`;
}

// 粉紅底的圓，橄欖色水面高度 = 百分比
function ring(percent) {
  const y = 142 * (1 - percent / 100);
  const wave = percent > 0 && percent < 100
    ? `M0 ${y}C14 ${y - 14} 30 ${y - 12} 44 ${y}S66 ${y + 8} 84 ${y}S108 ${y - 6} 118 ${y + 2}S134 ${y - 6} 142 ${y - 2}V142H0Z`
    : `M0 ${y}H142V142H0Z`;
  return `<div class="result__ring${percent < 55 ? ' result__ring--low' : ''}" aria-hidden="true">
    <svg viewBox="0 0 142 142"><rect width="142" height="142" style="fill:var(--pink-100)"/><path d="${wave}" style="fill:var(--olive-300)"/></svg>
    <b>${percent}%</b>
  </div>`;
}

function result(data) {
  const { percent, fixes } = scoreAssessment(data.answers);
  // species 不計分，只答它等於沒有分數可看
  const answered = Object.keys(data.answers).some((key) => key !== 'species');
  let list;
  if (!answered) list = `<p class="result__note">你把題目都跳過了，<a href="${START}">回去回答幾題</a>，才看得出準備程度。</p>`;
  else if (!fixes.length) list = '<p class="result__note">太好了，你準備得很周全，接下來幫牠建立檔案吧。</p>';
  else {
    list = `<h2>再做這 ${fixes.length} 件事就更安心</h2>
      <ul>${fixes.map((f) => `<li>${esc(f.text)}</li>`).join('')}</ul>`;
  }
  return `<div class="result">
    ${ring(percent)}
    <h1>你已經準備好 ${percent}%</h1>
    <section class="result__fixes">${list}</section>
    <div class="result__foot">
      ${disclaimer()}
      <button type="button" class="btn btn--primary" id="plan">建立我的終養計畫</button>
    </div>
  </div>`;
}

export async function view(arg) {
  const data = draft();
  const { step, redirect } = stepOf(arg, data);
  if (redirect) return shell('', null, { bleed: true });
  return shell(step === 'result' ? result(data) : quiz(step, data), null, { bleed: true });
}

// value 是 null 代表跳過
function answer(step, value) {
  const data = draft();
  const before = JSON.stringify([data.arrived, data.answers, data.worry]);
  if (step === 0) data.arrived = value === 0; // 跳過就當還沒到家，保留全部選項
  else if (step === 'worry') data.worry = value;
  else {
    const question = questionsFor(data.arrived)[step - 1];
    if (value === null) delete data.answers[question.key];
    else data.answers[question.key] = value;
  }
  // 改過答案：要重新走到最後才算做完，也要重新上傳
  if (JSON.stringify([data.arrived, data.answers, data.worry]) !== before) {
    data.done = false;
    data.readinessSaved = false;
  }
  if (step === 'worry') data.done = true;
  pendingAssessment.save(data);
  if (step === 'worry') return go('#/assess/result');
  return go(step === TOTAL ? '#/assess/worry' : `#/assess/${step + 1}`);
}

async function makePlan(button) {
  if (!S.session) return go('#/auth/signup'); // 註冊成功後由 app.js 帶上評估
  button.disabled = true;
  try {
    await carryOver(await import('../db.js'), todayISO());
  } catch (err) {
    console.error(err); // 暫存還在，下次開 App 會再試
    toast('評估結果暫時存不起來，下次打開會再試一次', true);
  }
  go('#/pet/new');
}

export function bind(root, arg) {
  const { step, redirect } = stepOf(arg, draft());
  if (redirect) return location.replace(redirect);
  if (step === 'result') {
    const button = root.querySelector('#plan');
    return button.addEventListener('click', () => makePlan(button));
  }
  const form = root.querySelector('#quiz');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const picked = form.querySelector('input:checked');
    if (!picked) return toast('先選一個答案，或按「先跳過」');
    answer(step, Number(picked.value));
  });
  root.querySelector('#skip').addEventListener('click', () => answer(step, null));
}
