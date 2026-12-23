// 飼養前準備度評估（登入後、建立檔案前）：#/assess/1～/8 題目、/worry 擔心程度、/result 結果
// 作答存在 pendingAssessment，重新整理不會不見
import { shell, disclaimer, toast, toastAfterNav, go } from '../ui.js';
import { READINESS_QUESTIONS, WORRY_QUESTION } from '../content.js';
import { scoreAssessment, pendingAssessment, carryOver } from '../logic/assess.js';
import { esc, todayISO } from '../util.js';

const TOTAL = READINESS_QUESTIONS.length;
const START = '#/assess/1';

const draft = () => {
  const data = pendingAssessment.load();
  return { ...data, answers: data?.answers ?? {} };
};

// 網址 → 目前這一步；不該出現的步驟回傳要改去的網址
function stepOf(arg, data) {
  if (arg === 'result') return data.done ? { step: 'result' } : { redirect: START };
  if (arg === 'worry') return { step: 'worry' };
  const n = Number(arg);
  return Number.isInteger(n) && n >= 1 && n <= TOTAL ? { step: n } : { redirect: START };
}

// 題目內容：標題、說明、選項 [值, 文字]、目前選的值
function screenOf(step, data) {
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
  const question = READINESS_QUESTIONS[step - 1];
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

// 綠色波浪頂條裡的小房子（評估建議.png）：粉紅從底往上填到百分比
const HOUSE = 'M75 0L150 68H128V140H22V68H0Z';
function ring(percent) {
  const y = 140 * (1 - percent / 100);
  return `<div class="result__sky" aria-hidden="true">
    <div class="result__ring${percent < 30 ? ' result__ring--low' : ''}">
      <svg viewBox="0 0 150 140"><clipPath id="house"><path d="${HOUSE}"/></clipPath>
        <g clip-path="url(#house)"><rect width="150" height="140" style="fill:var(--pink-100)"/><rect y="${y.toFixed(1)}" width="150" height="${(140 - y).toFixed(1)}" style="fill:var(--pink-400)"/></g>
      </svg>
      <b>${percent}%</b>
    </div>
    <svg class="result__waves" viewBox="0 0 402 40" preserveAspectRatio="none"><path d="M0 0H402V22Q380 6 350 18Q320 40 280 30Q250 20 230 6Q200 40 160 34Q130 30 115 8Q90 40 50 36Q20 34 0 14Z" style="fill:var(--olive-300)"/></svg>
  </div>`;
}

function result(data) {
  const { percent, fixes, skipped } = scoreAssessment(data.answers);
  const list = fixes.length
    ? `<h2>再做這 ${fixes.length} 件事就更安心</h2>
      <ul>${fixes.map((f) => `<li>${esc(f.text)}</li>`).join('')}</ul>`
    : '<p class="result__note">太好了，你準備得很周全，接下來幫牠建立檔案吧。</p>';
  return `<div class="result">
    ${ring(percent)}
    <h1>你已經準備好 ${percent}%</h1>
    ${skipped ? `<p class="result__skipped">（略過 ${skipped} 題）</p>` : ''}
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
  const before = JSON.stringify([data.answers, data.worry]);
  if (step === 'worry') data.worry = value;
  else {
    const question = READINESS_QUESTIONS[step - 1];
    if (value === null) delete data.answers[question.key];
    else data.answers[question.key] = value;
  }
  // 改過答案：要重新走到最後才算做完，也要重新上傳
  if (JSON.stringify([data.answers, data.worry]) !== before) {
    data.done = false;
    data.readinessSaved = false;
  }
  if (step === 'worry') data.done = true;
  pendingAssessment.save(data);
  if (step === 'worry') return go('#/assess/result');
  return go(step === TOTAL ? '#/assess/worry' : `#/assess/${step + 1}`);
}

async function makePlan(button) {
  button.disabled = true;
  try {
    await carryOver(await import('../db.js'), todayISO());
  } catch (err) {
    console.error(err); // 暫存還在，下次開 App 會再試
    toastAfterNav('評估結果暫時存不起來，下次打開會再試一次', true);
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
