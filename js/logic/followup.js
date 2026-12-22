// 求助的追問題目，以及把回答和描述換成固定規則的燈號。不做任何 I/O。
import { askGroups, DURATIONS } from '../content.js';
import { triage, assessRecords } from '../rules.js';
import { levelFromState, levelFromTriage } from './levels.js';
import { emergencyResult, detectEmergency } from './emergency.js';

const OTHER = 'other';
const same = (list) => list.map((v) => [v, v]);

const DURATION = { key: 'duration', q: '這個狀況多久了？', opts: DURATIONS.map((d) => [d.key, d.label]) };
const ENERGY = { key: 'energy', q: '牠現在精神如何？', opts: same(['很好', '普通', '沒精神']) };

function behaviourOpts(species) {
  const shared = ['一直躲起來', '一直叫'];
  if (species === 'dog') return same([...shared, '夾尾巴', '一直抓癢']);
  return same([...shared, '飛機耳', '母雞蹲而且不太動', '叫聲異常']);
}

// 每題 { key, q, opts: [[值, 文字]] }。物種和到家天數從寵物檔案帶入，不問
export function followupsFor(category, pet) {
  if (category === '吃飯') {
    const opts = [['不吃', '完全不吃'], ['吃很少', '吃得比較少'], ['吐了', '吃了會吐'], ['喝很多水', '水喝得比平常多'], [OTHER, '其他狀況']];
    return [{ key: 'eating', q: '現在吃得怎麼樣？', opts }, DURATION, ENERGY];
  }
  if (category === '生病') {
    const opts = [['吐了', '吐了'], ['拉肚子', '拉肚子'], ['蹲很久尿不出來', '蹲很久尿不出來'], ['打噴嚏', '打噴嚏'], ['一直抓癢', '一直抓癢'], [OTHER, '其他狀況']];
    return [{ key: 'sign', q: '主要是什麼狀況？', opts }, DURATION, ENERGY];
  }
  if (category === '行為') {
    const opts = [...behaviourOpts(pet?.species), [OTHER, '其他行為']];
    return [{ key: 'behaviour', q: '最讓你在意的是？', opts }, DURATION, ENERGY];
  }
  return [DURATION, ENERGY];
}

// 描述裡的說法 → 規則表的症狀。「沒有吐」也會算到，寧可保守。
// 每個式子要把整個說法吃掉，剩下的字才能判斷「有沒有認不得的內容」
const WORDS = [
  ['不吃', /不吃|沒吃|不肯吃|不願意吃|沒有吃|吃不下/],
  ['吃很少', /吃很少|吃得很?少|吃比較少|食慾(不太好|不好|變差|不佳|差)?/],
  ['吐了', /吐(?!舌)/],
  ['喝很多水', /(喝很多|喝好多|一直喝)水?/],
  ['拉肚子', /拉肚子|腹瀉|軟便|水便|拉稀/],
  ['蹲很久尿不出來', /(蹲很久)?(尿不出來?|沒尿|沒有尿)/],
  ['尿很多', /尿很多|一直尿/],
  ['沒有便便', /沒便便|沒有便便|沒大便|便秘/],
  ['一直躲起來', /躲(起來|著)?/],
  ['一直叫', /一直叫|亂叫|狂叫/],
  ['沒精神', /沒精神|沒什麼精神|沒力|懶洋洋|虛弱/],
  ['一直抓癢', /抓癢|很癢|一直抓(身體|身|耳朵|耳|自己)/],
  ['打噴嚏', /打?噴嚏/],
  ['母雞蹲而且不太動', /母雞蹲(而且不太動)?/, 'cat'],
  ['叫聲異常', /叫聲(異常|怪怪的|不一樣)?/, 'cat'],
  ['飛機耳', /飛機耳/, 'cat'],
  ['夾尾巴', /夾尾巴/, 'dog'],
];

// 不影響判斷的字。這裡不能放「不」「沒」或任何身體部位
const FILLER = /怎麼辦|怎麼了|請問|我家的?|我的|寵物|毛孩|小貓|貓咪|貓|小狗|狗狗|狗|今天|昨天|早上|中午|下午|晚上|剛剛|剛才|最近|這幾天|兩天|一天|開始|已經|有一點|有點|一點|好像|可以|起來|一直|而且|然後|還有|並且|但是|但|跟|和|牠|他|她|它|有|都|也|還|又|就|很|了|著|的|得|嗎|呢|啊|耶|喔|哦/g;

const wordsFor = (species) => {
  const own = species === 'dog' ? 'dog' : 'cat';
  return WORDS.filter(([, , only]) => !only || only === own);
};

export function matchSymptoms(text, species) {
  return wordsFor(species).filter(([, re]) => re.test(text)).map(([name]) => name);
}

// unmatched：拿掉認得的說法、標點和虛詞之後還有字，代表有看不懂的內容
export function textToSymptoms(text, species, petName) {
  let rest = wordsFor(species).reduce((left, [, re]) => left.replace(new RegExp(re.source, 'g'), ' '), text);
  if (petName) rest = rest.replaceAll(petName, ' ');
  rest = rest.replace(FILLER, ' ').replace(/[\s\p{P}\p{S}]/gu, '');
  return { symptoms: matchSymptoms(text, species), unmatched: rest.length > 0 };
}
const RANK = { green: 0, yellow: 1, red: 2 };
const worse = (a, b) => ((RANK[b] ?? -1) > (RANK[a] ?? -1) ? b : a);

const SEE_VET = {
  cat: ['超過 24 小時完全不吃', '一直吐，或吐出、排出帶血', '尿不出來', '呼吸困難或抽搐', '一直躺著不動'],
  dog: ['超過 24 小時完全不吃', '一直吐，或吐出、排出帶血', '肚子脹或呼吸急促', '抽搐', '一直躺著不動'],
};

const UNKNOWN = '這個狀況不在固定規則裡，保守起見請醫院幫忙確認';

// ruleLevel 是 null 代表規則查不到（由 mergeLevel 墊到黃燈）
export function ruleCheck({ category, answers = {}, description = '', pet, logs = [], today }) {
  const animal = { ...pet, species: pet?.species ?? 'cat', adopted_on: pet?.adopted_on ?? today };
  const known = new Set(askGroups(animal.species).flatMap((g) => g.items));
  const main = answers.eating ?? answers.sign ?? answers.behaviour;
  const { symptoms: typed, unmatched } = textToSymptoms(description, animal.species, pet?.name);
  const extra = answers.energy === '沒精神' ? ['沒精神'] : [];
  const symptoms = [...new Set([main, ...typed, ...extra].filter((s) => known.has(s)))];
  // 只知道「沒精神」不算看懂了主要狀況
  const understood = known.has(main) || typed.length > 0;
  const duration = answers.duration ?? 'today';

  const t = triage(symptoms, duration, animal, logs, today);
  let ruleLevel = understood ? levelFromTriage(t.level) : null;
  let reasons = !understood ? [UNKNOWN] : t.level > 0 ? [...new Set(t.why)] : [t.body];

  const record = assessRecords(logs, animal, today);
  const fromRecord = levelFromState(record.state);
  // 紀錄穩定不能讓查不到的狀況變綠燈，只有紅燈可以蓋過下限黃燈
  if (fromRecord && fromRecord !== 'green' && (ruleLevel || fromRecord === 'red')) {
    if (RANK[fromRecord] > RANK[ruleLevel ?? 'yellow']) reasons = [];
    ruleLevel = worse(ruleLevel, fromRecord);
    reasons = [...reasons, ...record.evidence.slice(0, 2)];
  }

  // 有看不懂的內容就不能是綠燈；黃燈、紅燈維持原樣
  if (unmatched && ruleLevel === 'green') {
    ruleLevel = null;
    reasons = [UNKNOWN];
  }

  const danger = detectEmergency(description);
  if (danger) {
    ruleLevel = 'red';
    reasons = [...new Set([...emergencyResult(danger, animal.species).reasons, ...(understood ? reasons : [])])];
  } else if (/血/.test(description) && (ruleLevel === 'green' || ruleLevel === null)) {
    ruleLevel = 'yellow';
    reasons = ['描述裡提到血，建議請醫院確認'];
  }

  return { ruleLevel, reasons, todo: t.todo, seeVetIf: SEE_VET[animal.species] ?? SEE_VET.cat, symptoms, duration };
}
