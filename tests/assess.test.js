import test from 'node:test';
import assert from 'node:assert/strict';
import { questionsFor, scoreAssessment, pendingAssessment } from '../js/logic/assess.js';
import { READINESS_QUESTIONS, WORRY_QUESTION } from '../js/content.js';

const labels = (q) => q.opts.map((o) => o[0]);
const byKey = (key) => READINESS_QUESTIONS.find((q) => q.key === key);
const indexOf = (key, label) => {
  const i = labels(byKey(key)).indexOf(label);
  assert.notEqual(i, -1, `${key} 沒有選項 ${label}`);
  return i;
};
const best = () => Object.fromEntries(READINESS_QUESTIONS.map((q) => {
  const max = Math.max(...q.opts.map((o) => o[1]));
  return [q.key, q.opts.findIndex((o) => o[1] === max)];
}));

test('還沒到家：8 題依序，含「還沒決定」', () => {
  const qs = questionsFor(false);
  assert.deepEqual(qs.map((q) => q.key), ['species', 'time', 'budget', 'housing', 'family', 'change', 'backup', 'lifespan']);
  assert.deepEqual(labels(qs[0]), ['貓', '狗', '還沒決定']);
});

test('已到家：沒有「還沒決定」，且不改到原始題庫', () => {
  const qs = questionsFor(true);
  assert.equal(qs.length, 8);
  assert.ok(qs.every((q) => !labels(q).includes('還沒決定')));
  assert.ok(labels(byKey('species')).includes('還沒決定'));
});

test('指定的題目文字與選項', () => {
  assert.equal(byKey('change').q, '未來一兩年有搬家、換工作、生小孩或感情變化嗎？');
  assert.equal(byKey('lifespan').q, '你知道牠可能陪你 15 年以上嗎？');
  assert.ok(labels(byKey('housing')).includes('租屋，還沒問房東'));
  assert.ok(labels(byKey('family')).includes('有人會過敏'));
});

test('擔心程度是獨立的 1–5 題，不在計分題庫', () => {
  assert.equal(WORRY_QUESTION.q, '你現在對養牠有多擔心？');
  assert.deepEqual([WORRY_QUESTION.min, WORRY_QUESTION.max], [1, 5]);
  assert.ok(!READINESS_QUESTIONS.some((q) => q.key === WORRY_QUESTION.key));
  assert.equal(scoreAssessment({ ...best(), worry: 4 }).percent, 100);
});

test('租屋還沒問房東排第一', () => {
  const answers = { ...best(), time: 0, housing: indexOf('housing', '租屋，還沒問房東') };
  const { fixes } = scoreAssessment(answers);
  assert.equal(fixes[0].key, 'housing');
  assert.equal(fixes[0].risk, true);
  assert.match(fixes[0].text, /房東/);
});

test('有人會過敏：用過敏專用的補救文字', () => {
  const { fixes } = scoreAssessment({ ...best(), family: indexOf('family', '有人會過敏') });
  assert.equal(fixes[0].key, 'family');
  assert.match(fixes[0].text, /過敏/);
  assert.doesNotMatch(fixes[0].text, /還沒確認/);
});

test('風險排前面，其餘依題目順序', () => {
  const { fixes } = scoreAssessment({
    ...best(), time: 0, budget: 0, family: indexOf('family', '有人會過敏'), change: 0, backup: 0,
  });
  assert.deepEqual(fixes.map((f) => [f.key, f.risk]), [
    ['family', true], ['change', true], ['time', false], ['budget', false], ['backup', false],
  ]);
  assert.equal(fixes[2].text, byKey('time').gap);
});

test('housing、family、change 的最低選項都是風險', () => {
  for (const key of ['housing', 'family', 'change']) {
    assert.equal(scoreAssessment({ ...best(), [key]: 0 }).fixes[0].risk, true, key);
  }
});

test('全部最佳答案：100% 且沒有補救項目', () => {
  assert.deepEqual(scoreAssessment(best()), { percent: 100, fixes: [] });
});

test('species 不影響分數', () => {
  for (const species of [0, 1, 2]) assert.equal(scoreAssessment({ ...best(), species }).percent, 100);
});

test('percent 是四捨五入的整數；沒作答算 0 分', () => {
  const max = READINESS_QUESTIONS.reduce((n, q) => n + Math.max(...q.opts.map((o) => o[1])), 0);
  assert.equal(scoreAssessment({ time: 1 }).percent, Math.round((10 / max) * 100));
  assert.deepEqual(scoreAssessment({}), { percent: 0, fixes: [] });
});

test('永遠不回傳 blocked', () => {
  const worst = Object.fromEntries(READINESS_QUESTIONS.map((q) => [q.key, 0]));
  for (const answers of [{}, best(), worst]) assert.ok(!('blocked' in scoreAssessment(answers)));
});

const withStorage = (storage, fn) => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try { fn(); } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
};
const memory = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    keys: () => [...m.keys()],
  };
};

test('pendingAssessment：存、讀、清除', () => {
  withStorage(memory(), () => {
    assert.equal(pendingAssessment.load(), null);
    pendingAssessment.save({ answers: { time: 1 }, worry: 3 });
    assert.deepEqual(pendingAssessment.load(), { answers: { time: 1 }, worry: 3 });
    pendingAssessment.clear();
    assert.equal(pendingAssessment.load(), null);
  });
});

test('pendingAssessment：資料壞掉時回傳 null', () => {
  const storage = memory();
  withStorage(storage, () => {
    pendingAssessment.save({});
    const [key] = storage.keys();
    for (const bad of ['{oops', '5', '"x"', '[1]']) {
      storage.setItem(key, bad);
      assert.equal(pendingAssessment.load(), null, bad);
    }
  });
});

test('pendingAssessment：localStorage 丟錯或不存在都不會壞', () => {
  const fail = () => { throw new Error('denied'); };
  for (const storage of [{ getItem: fail, setItem: fail, removeItem: fail }, undefined]) {
    withStorage(storage, () => {
      assert.doesNotThrow(() => pendingAssessment.save({ a: 1 }));
      assert.equal(pendingAssessment.load(), null);
      assert.doesNotThrow(() => pendingAssessment.clear());
    });
  }
});
