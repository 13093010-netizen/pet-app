// advice-screen
// 我有點撐不下去了：#/struggle 選困擾、#/struggle/<key> 資源與最後一步
import { shell, topbar, disclaimer } from '../ui.js';
import { STRUGGLES, REHOME_STEPS } from '../content.js';
import { esc } from '../util.js';

const find = (key) => STRUGGLES.find((s) => s.key === key);

const CONTACT = '<div id="contact"></div>';

function choose() {
  return `${topbar('我有點撐不下去了', '#/help')}
    <p>會累、會想放棄，很多飼主都經歷過。現在最困擾你的是什麼？</p>
    <nav class="pills" aria-label="主要困擾">${STRUGGLES.map((s) => `<a class="quiz__opt" href="#/struggle/${s.key}"><i class="ring"></i><span>${s.label}</span></a>`).join('')}</nav>
    ${CONTACT}`;
}

function help(s) {
  return `${topbar(s.label, '#/struggle')}
    <section class="card"><h2 class="card-title">可以先試試</h2><ul class="bullets">${s.resources.map((r) => `<li>${r}</li>`).join('')}</ul>
      ${s.key === 'money' ? '<a class="card__link" href="#/help/cost">看常見項目的費用區間</a>' : ''}
    </section>
    ${CONTACT}
    <button type="button" class="btn btn--plain" id="last" aria-expanded="false" aria-controls="rehome">最後一步：真的照顧不了時</button>
    <section class="card" id="rehome" hidden><h2 class="card-title">負責任送養</h2><ol class="bullets">${REHOME_STEPS.map((r) => `<li>${r}</li>`).join('')}</ol></section>
    ${disclaimer()}`;
}

export async function view(arg) {
  const s = find(arg);
  return shell(s ? help(s) : choose(), 'help');
}

// 緊急照顧人另外讀，讀不到不影響上面的內容
async function showContact(box) {
  try {
    const db = await import('../db.js');
    const contact = await db.getEmergencyContact();
    if (!contact || !box.isConnected) return;
    box.innerHTML = `<section class="card"><h2 class="card-title">緊急照顧人</h2>
      <p>${esc(contact.name)}，可以請他幫忙幾天。</p>
      <a class="btn btn--primary" href="tel:${esc(contact.phone)}">打給 ${esc(contact.name)}</a></section>`;
  } catch (err) {
    console.error(err);
  }
}

export function bind(root) {
  showContact(root.querySelector('#contact'));
  const last = root.querySelector('#last');
  last?.addEventListener('click', () => {
    const box = root.querySelector('#rehome');
    box.hidden = !box.hidden;
    last.setAttribute('aria-expanded', String(!box.hidden));
  });
}
