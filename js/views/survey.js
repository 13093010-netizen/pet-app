// 飼主狀態問卷：#/survey。第一次先說明用途、取得同意；第 7、14、21、30 天三題
import { shell, topbar, toast, toastAfterNav, go } from '../ui.js';
import { WORRY_QUESTION } from '../content.js';
import { journeyDay } from '../logic/journey.js';
import { setMoodConsent } from '../logic/assess.js';
import { surveyDue, surveyedDays, SURVEY_DAYS } from '../logic/wellbeing.js';
import { isMissing } from '../logic/account.js';
import { S } from '../state.js';
import { errText } from '../errors.js';
import { todayISO } from '../util.js';
import { saveMoodDay } from '../db-mood.js';

const SOON = '功能準備中';
const LAST = SURVEY_DAYS.at(-1);

const option = (name, value, label) =>
  `<label class="quiz__opt"><input type="radio" name="${name}" value="${value}" required><span>${label}</span></label>`;
const question = (legend, options) => `<fieldset class="ask__q"><legend>${legend}</legend>${options}</fieldset>`;
const yesNo = (name) => option(name, 'yes', '有') + option(name, 'no', '沒有');

const note = (text, link = '#/home', label = '回到主頁') =>
  `<section class="card"><p>${text}</p></section><a class="btn btn--primary" href="${link}">${label}</a>`;

function consentForm() {
  return `<section class="card">
      <h2 class="card-title">開始之前，先徵求你的同意</h2>
      <p>我們想在第 7、14、21、30 天問你三個小問題：有多擔心、有沒有想過放棄、知不知道下一步，用來看這個陪伴期有沒有幫你安心一點。</p>
      <p>每個人的分數只有你自己看得到；做成效統計時只用不含身分的平均值。隨時可以在個人設定關掉。</p>
    </section>
    <form id="consent-form">
      <label class="quiz__opt"><input type="checkbox" name="agree" required><span>我同意記錄我的回答</span></label>
      <button type="submit" class="btn btn--primary">同意並開始</button>
      <button type="button" class="btn btn--plain" id="decline">不同意</button>
    </form>`;
}

export function questionsHtml(due) {
  const { q, min, max } = WORRY_QUESTION;
  const ends = { [min]: `${min} 不擔心`, [max]: `${max} 非常擔心` };
  const scores = Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => option('worry', n, ends[n] ?? n)).join('');
  return `<form class="ask" id="survey-form" data-day="${due}">
    ${question(q, scores)}
    ${question(due === LAST ? '這 30 天有想過放棄嗎？' : '這週有想過放棄嗎？', yesNo('want_quit'))}
    ${question('遇到狀況時，你知道下一步嗎？', option('knows_next', 'yes', '知道') + option('knows_next', 'no', '還不知道'))}
    <p class="form-error" role="alert"></p>
    <button type="submit" class="btn btn--primary">送出</button>
  </form>`;
}

export function surveyHtml({ due, consent, unavailable = false }) {
  const body = unavailable ? note('問卷功能準備中，晚點再來。')
    : consent === false ? note('你選擇不記錄這些回答。想開啟的話，可以到個人設定的「我的資料與隱私」。', '#/settings', '到個人設定')
      : due === null ? note('現在沒有要填的問卷。')
        : consent === null ? consentForm() : questionsHtml(due);
  return shell(`${topbar(due ? `第 ${due} 天的小問卷` : '小問卷', '#/home')}${body}`, 'home');
}

export async function view() {
  const { pet } = S;
  if (!pet) return surveyHtml({ due: null, consent: true });
  try {
    const db = await import('../db.js');
    const [consent, moods] = await Promise.all([db.getConsent('mood'), db.listMoods()]);
    const due = surveyDue(journeyDay(pet.adopted_on, todayISO()).day, true, surveyedDays(moods));
    return surveyHtml({ due, consent });
  } catch (err) {
    if (!isMissing(err)) throw err;
    return surveyHtml({ due: null, consent: null, unavailable: true });
  }
}

async function guarded(button, work) {
  button.disabled = true;
  try {
    await work(await import('../db.js'));
  } catch (err) {
    console.error(err);
    toast(isMissing(err) ? SOON : errText(err), true);
  }
  button.disabled = false;
}

export function bind(root) {
  if (root.textContent.includes('問卷功能準備中')) toast(SOON);

  const consent = root.querySelector('#consent-form');
  consent?.addEventListener('submit', (e) => {
    e.preventDefault();
    guarded(consent.querySelector('[type=submit]'), async (db) => {
      await setMoodConsent(db, true);
      go('#/survey');
    });
  });
  root.querySelector('#decline')?.addEventListener('click', (e) => guarded(e.currentTarget, async (db) => {
    await setMoodConsent(db, false);
    go('#/home');
  }));

  bindQuestions(root, () => go('#/home'));
}

// 送出三題；畢業回顧也用同一份
export function bindQuestions(root, after) {
  const form = root.querySelector('#survey-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    guarded(form.querySelector('[type=submit]'), async () => {
      const saved = await saveMoodDay({
        day: Number(form.dataset.day),
        mood: Number(data.get('worry')),
        want_quit: data.get('want_quit') === 'yes',
        knows_next: data.get('knows_next') === 'yes',
      });
      if (!saved) return;
      toastAfterNav('記下來了');
      after();
    });
  });
}
