import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { questionsFor, scoreAssessment, pendingAssessment, pendingWorry, carryOver } from '../js/logic/assess.js';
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

// docs/ui/v2/README.md 的「Assessment copy」，逐字比對
const readme = readFileSync(new URL('../docs/ui/v2/README.md', import.meta.url), 'utf8');
const COPY = readme.split('## Assessment copy')[1].split('## User decisions')[0]
  .split('\n').filter((l) => /^\d /.test(l))
  .map((l) => {
    const [q, help, opts] = l.slice(2).split(' / ');
    return { q, help, opts: opts.split('・') };
  });

test('8 題的順序、題目、說明、選項和 README 一字不差', () => {
  assert.equal(COPY.length, 8);
  assert.deepEqual(questionsFor(false).map((q) => ({ q: q.q, help: q.help, opts: labels(q) })), COPY);
  assert.deepEqual(READINESS_QUESTIONS.map((q) => q.key),
    ['species', 'time', 'housing', 'budget', 'family', 'allergy', 'backup', 'change']);
});

test('已到家：沒有「還沒決定」，且不改到原始題庫', () => {
  const qs = questionsFor(true);
  assert.equal(qs.length, 8);
  assert.ok(qs.every((q) => !labels(q).includes('還沒決定')));
  assert.ok(labels(byKey('species')).includes('還沒決定'));
});

test('第 8 題包含感情變化', () => {
  assert.ok(byKey('change').q.includes('搬家、換工作、生小孩或感情變化'));
});

test('擔心程度是獨立的 1–5 題，不在計分題庫', () => {
  assert.equal(WORRY_QUESTION.q, '你現在對養牠有多擔心？');
  assert.deepEqual([WORRY_QUESTION.min, WORRY_QUESTION.max], [1, 5]);
  assert.ok(!READINESS_QUESTIONS.some((q) => q.key === WORRY_QUESTION.key));
  assert.equal(scoreAssessment({ ...best(), worry: 4 }).percent, 100);
});

test('租屋還沒問房東排第一', () => {
  const answers = { ...best(), time: indexOf('time', '通常 9 點以後'), housing: indexOf('housing', '租屋，還沒問房東') };
  const { fixes } = scoreAssessment(answers);
  assert.equal(fixes[0].key, 'housing');
  assert.equal(fixes[0].risk, true);
  assert.match(fixes[0].text, /房東/);
});

test('指定的高風險選項', () => {
  for (const [key, label] of [['housing', '租屋，還沒問房東'], ['housing', '學生或員工宿舍'],
    ['family', '有人反對'], ['allergy', '有人會過敏'], ['change', '確定會']]) {
    const { fixes } = scoreAssessment({ ...best(), [key]: indexOf(key, label) });
    assert.deepEqual(fixes.map((f) => [f.key, f.risk]), [[key, true]], label);
  }
  const risky = READINESS_QUESTIONS.flatMap((q) => q.opts.filter((o) => o[2] === 'risk'));
  assert.equal(risky.length, 5);
});

test('各選項專用的補救文字（照結果頁設計稿的寫法）', () => {
  const text = (key, label) => scoreAssessment({ ...best(), [key]: indexOf(key, label) }).fixes[0].text;
  assert.equal(text('budget', '1,500 元以下'), '規劃每月飼養預算');
  assert.equal(text('family', '有人還沒問過'), '和同住的人取得共識');
  assert.equal(text('change', '有可能'), '預先想好生活變動的應對方式');
  assert.match(text('allergy', '有人會過敏'), /過敏/);
  assert.match(text('housing', '學生或員工宿舍'), /宿舍/);
});

test('風險排前面，其餘依題目順序', () => {
  const { fixes } = scoreAssessment({
    ...best(), time: indexOf('time', '通常 9 點以後'), budget: 0, allergy: indexOf('allergy', '有人會過敏'),
    backup: indexOf('backup', '還沒想過'), change: indexOf('change', '確定會'),
  });
  assert.deepEqual(fixes.map((f) => [f.key, f.risk]), [
    ['allergy', true], ['change', true], ['time', false], ['budget', false], ['backup', false],
  ]);
});

test('全部最佳答案：100% 且沒有補救項目', () => {
  assert.deepEqual(scoreAssessment(best()), { percent: 100, fixes: [], skipped: 0 });
});

test('species 不影響分數', () => {
  for (const species of [0, 1, 2]) assert.equal(scoreAssessment({ ...best(), species }).percent, 100);
});

test('跳過的題目不計分', () => {
  const { time, ...rest } = best();
  assert.equal(scoreAssessment(rest).percent, 100);
  const max = (key) => Math.max(...byKey(key).opts.map((o) => o[1]));
  const { percent } = scoreAssessment({ budget: 0, backup: 0 });
  assert.equal(percent, Math.round((max('backup') / (max('backup') + max('budget'))) * 100));
});

test('每個跳過的題目都是一個補救項目，排在風險項目後面', () => {
  const { time, allergy, ...rest } = best();
  const { fixes, skipped } = scoreAssessment({ ...rest, budget: 0, change: indexOf('change', '確定會') });
  assert.equal(skipped, 2);
  assert.deepEqual(fixes.map((f) => f.key), ['change', 'time', 'allergy', 'budget']);
  assert.equal(fixes[1].text, `回答略過的題目：${byKey('time').q}`);
  assert.equal(fixes[1].risk, false);
});

test('全部跳過：0%、8 個略過', () => {
  const { percent, fixes, skipped } = scoreAssessment({});
  assert.deepEqual([percent, fixes.length, skipped], [0, 8, 8]);
});

test('永遠不回傳 blocked', () => {
  const worst = Object.fromEntries(READINESS_QUESTIONS.map((q) => [q.key, q.opts.length - 1]));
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

test('pendingAssessment：localStorage 丟錯或不存在時改存記憶體', () => {
  const fail = () => { throw new Error('denied'); };
  for (const storage of [{ getItem: fail, setItem: fail, removeItem: fail }, undefined]) {
    withStorage(storage, () => {
      assert.doesNotThrow(() => pendingAssessment.save({ a: 1 }));
      assert.deepEqual(pendingAssessment.load(), { a: 1 });
      assert.doesNotThrow(() => pendingAssessment.clear());
      assert.equal(pendingAssessment.load(), null);
    });
  }
});

test('pendingAssessment：只有寫入失敗（配額滿）也讀得到剛存的值', () => {
  withStorage({ getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} }, () => {
    pendingAssessment.save({ a: 2 });
    assert.deepEqual(pendingAssessment.load(), { a: 2 });
    pendingAssessment.clear();
    assert.equal(pendingAssessment.load(), null);
  });
});

const recorder = (fail = {}) => {
  const calls = [];
  const fn = (name) => async (...args) => {
    if (fail[name]) throw new Error(name);
    calls.push([name, ...args]);
  };
  return { calls, db: { saveReadiness: fn('saveReadiness'), saveMoodDay: fn('saveMoodDay'), getConsent: async () => true } };
};
const withMemory = async (value, run) => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: memory(), configurable: true, writable: true });
  try {
    pendingAssessment.save(value);
    await run();
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
};

test('carryOver：存準備度、擔心程度記為第 0 天，然後清掉', async () => {
  await withMemory({ arrived: false, answers: { backup: 0 }, worry: 4, done: true }, async () => {
    const { calls, db } = recorder();
    assert.equal(await carryOver(db, '2026-12-23', db.saveMoodDay), true);
    assert.deepEqual(calls, [
      ['saveReadiness', { arrived: false, backup: 0 }, 100],
      ['saveMoodDay', { day: 0, mood: 4 }, '2026-12-23'],
    ]);
    assert.equal(pendingAssessment.load(), null);
    assert.equal(await carryOver(db, '2026-12-23', db.saveMoodDay), false);
  });
});

test('carryOver：沒做完的評估不上傳也不清掉；沒答擔心題不存心情', async () => {
  await withMemory({ arrived: true, answers: { backup: 0 } }, async () => {
    const { calls, db } = recorder();
    assert.equal(await carryOver(db, '2026-12-23', db.saveMoodDay), false);
    assert.equal(calls.length, 0);
    assert.ok(pendingAssessment.load());
    pendingAssessment.save({ arrived: true, answers: {}, worry: null, done: true });
    await carryOver(db, '2026-12-23', db.saveMoodDay);
    assert.deepEqual(calls.map((c) => c[0]), ['saveReadiness']);
  });
});

test('carryOver：存心情失敗時保留暫存，重試不重複存準備度', async () => {
  await withMemory({ arrived: false, answers: { backup: 0 }, worry: 2, done: true }, async () => {
    const bad = recorder({ saveMoodDay: true });
    assert.equal(await carryOver(bad.db, '2026-12-23', bad.db.saveMoodDay), true);
    assert.equal(pendingWorry.load().score, 2);
    const good = recorder();
    await carryOver(good.db, '2026-12-23', good.db.saveMoodDay);
    assert.deepEqual(good.calls.map((c) => c[0]), ['saveMoodDay']);
  });
});

test('carryOver：同時呼叫兩次只存一次', async () => {
  await withMemory({ arrived: false, answers: {}, worry: 1, done: true }, async () => {
    const { calls, db } = recorder();
    await Promise.all([carryOver(db, '2026-12-23', db.saveMoodDay), carryOver(db, '2026-12-23', db.saveMoodDay)]);
    assert.equal(calls.length, 2);
  });
});

test('carryOver：問卷功能還沒開放時保留暫存，下次再存第 0 天', async () => {
  await withMemory({ arrived: false, answers: {}, worry: 3, done: true }, async () => {
    const { db } = recorder();
    assert.equal(await carryOver(db, '2026-12-23', async () => false), true);
    assert.equal(pendingWorry.load().score, 3);
    assert.equal(pendingAssessment.load(), null);
    pendingWorry.clear();
  });
});
