import test from 'node:test';
import assert from 'node:assert/strict';
import { observations, steadyFields, weightSeries, levelAmount, parseAmount, noteWithWeight, noteWithCheck, appendCheckToLog, buildPatch, NOTE_MAX } from '../js/logic/observe.js';
import { addDays } from '../js/util.js';

const TODAY = '2026-12-23';
// values[0] 是最早那天，最後一個是今天
const series = (field, values) => values.map((v, i) => ({ log_date: addDays(TODAY, i - values.length + 1), [field]: v }));

test('連續兩天喝水明顯變少', () => {
  const out = observations(series('water_ml', [100, 105, 95, 100, 100, 40, 40]), TODAY);
  assert.equal(out.length, 1);
  assert.equal(out[0].field, 'water_ml');
  assert.match(out[0].text, /喝水.*少/);
});

test('今天還沒記，看昨天和前天', () => {
  const logs = series('food_g', [50, 50, 50, 20, 20, null]);
  assert.equal(observations(logs, TODAY)[0].field, 'food_g');
});

test('只有一天變少不提；變多會提', () => {
  assert.deepEqual(observations(series('water_ml', [100, 100, 100, 100, 40]), TODAY), []);
  assert.match(observations(series('urine_count', [2, 2, 2, 5, 5]), TODAY)[0].text, /小便.*多/);
});

test('基準不到 3 天就不下結論', () => {
  assert.deepEqual(observations(series('water_ml', [100, 100, 40, 40]), TODAY), []);
  assert.deepEqual(observations([], TODAY), []);
});

test('只有少中高的舊紀錄也能比', () => {
  assert.equal(observations(series('water', [1, 1, 1, 0, 0]), TODAY)[0].field, 'water_ml');
});

test('欄位是 null 不會出錯', () => {
  const logs = series('water_ml', [null, null, null, null, null]).map((l) => ({ ...l, food_g: null, urine_count: null, note: null, water: null }));
  assert.deepEqual(observations(logs, TODAY), []);
  assert.deepEqual(weightSeries(logs), []);
});

test('體重曲線：8 天資料照日期排，跳過沒記的', () => {
  const notes = ['體重 3.9 kg', '體重 3.95 kg', null, '散步\n體重 4 kg', '沒量', '體重 4.05 kg', '體重 4.1 kg\n建議：綠燈', '體重 4.15 kg'];
  const logs = series('note', notes).reverse();
  const out = weightSeries(logs);
  assert.deepEqual(out.map((p) => p.kg), [3.9, 3.95, 4, 4.05, 4.1, 4.15]);
  assert.deepEqual(out.map((p) => p.date), [...out.map((p) => p.date)].sort());
});

test('少中高換算成大約的量；沒有基準就不猜', () => {
  assert.equal(levelAmount('water', 'low', 100), 60);
  assert.equal(levelAmount('water', 'mid', 100), 100);
  assert.equal(levelAmount('food', 'high', 50), 70);
  assert.equal(levelAmount('urine', 'high', 3), 4);
  assert.equal(levelAmount('water', 'low', null), null);
  assert.equal(levelAmount('weight', 'mid', 4), null);
});

test('詳細數量：單位換算和範圍', () => {
  assert.equal(parseAmount('water', '1.2', 'L'), 1200);
  assert.equal(parseAmount('food', '0.05', 'kg'), 50);
  assert.equal(parseAmount('weight', '4150', 'g'), 4.15);
  assert.equal(parseAmount('urine', '3', '次'), 3);
  assert.equal(parseAmount('water', '  ', 'ml'), null);
  for (const [f, v, u] of [['urine', '51', '次'], ['water', '-1', 'ml'], ['weight', '0', 'kg'], ['food', 'abc', 'g']]) {
    assert.throws(() => parseAmount(f, v, u), RangeError);
  }
});

test('紀錄的欄位：只寫自己那一項', () => {
  assert.deepEqual(buildPatch('water', 'low', null), { water: 0, water_ml: null });
  assert.deepEqual(buildPatch('food', null, 40), { food: null, food_g: 40 });
  assert.deepEqual(buildPatch('urine', 'high', 4), { urine: 2, urine_count: 4 });
});

test('備註：體重覆蓋舊的一行，原本的文字保留', () => {
  assert.equal(noteWithWeight('散步\n體重 4 kg', 4.15), '散步\n體重 4.15 kg');
  assert.equal(noteWithWeight(null, 4), '體重 4 kg');
  assert.throws(() => noteWithWeight('字'.repeat(NOTE_MAX), 4), RangeError);
});

test('備註：加入建議，重複的不再加，超過上限只截新的一行', () => {
  const card = { level: 'yellow', title: '今天聯絡醫院', reasons: ['吐了兩次'] };
  const once = noteWithCheck('散步', card);
  assert.equal(once, '散步\n建議：黃燈・今天聯絡醫院（吐了兩次）');
  assert.equal(noteWithCheck(once, card), once);
  const old = '字'.repeat(NOTE_MAX - 10);
  const full = noteWithCheck(old, card);
  assert.ok(full.startsWith(`${old}\n`));
  assert.equal(full.length, NOTE_MAX);
  assert.throws(() => noteWithCheck('字'.repeat(NOTE_MAX - 3), card), RangeError);
});

test('加入今天的紀錄：有紀錄就接在後面，沒有就新增', async () => {
  const card = { level: 'green', title: '目前的狀況可以先觀察', reasons: [] };
  const saved = [];
  const db = (row) => ({ getLog: async () => row, saveLog: async (log) => saved.push(log) });
  await appendCheckToLog(db(null), 'p', card, TODAY);
  await appendCheckToLog(db({ note: '舊的', food_g: 40 }), 'p', card, TODAY);
  assert.deepEqual(saved[0], { pet_id: 'p', log_date: TODAY, note: '建議：綠燈・目前的狀況可以先觀察' });
  assert.equal(saved[1].note, '舊的\n建議：綠燈・目前的狀況可以先觀察');
  assert.equal(saved[1].food_g, undefined);
});

test('每一項觀察都列出來，不只第一個', () => {
  const logs = series('water_ml', [100, 100, 100, 40, 40]).map((l, i) => ({ ...l, food_g: [50, 50, 50, 20, 20][i] }));
  assert.deepEqual(observations(logs, TODAY, 'cat').map((o) => o.field), ['water_ml', 'food_g']);
});

test('貓今天沒尿：紅色提醒排第一，喝水變多照樣列出', () => {
  const logs = series('urine_count', [3, 3, 3, 0, 0]).map((l, i) => ({ ...l, water_ml: [100, 100, 100, 200, 200][i] }));
  const out = observations(logs, TODAY, 'cat');
  assert.deepEqual(out[0], { field: 'urine_count', level: 'red', emergency: 'cat_no_urine', text: '貓咪今天沒有尿尿，請立刻就醫' });
  assert.equal(out[1].field, 'water_ml');
  assert.equal(out.length, 2);
  assert.equal(observations(series('urine_count', [0]), TODAY, 'cat')[0].level, 'red');
});

test('貓點了「少」就給黃色提醒，填了次數也一樣，但不說沒尿', () => {
  const yellow = { field: 'urine_count', level: 'yellow', text: '尿量明顯變少，今天聯絡醫院' };
  assert.deepEqual(observations([{ log_date: TODAY, urine: 0, urine_count: 2 }], TODAY, 'cat'), [yellow]);
  const usual = series('urine_count', [3, 3, 3, 3, 5]);
  usual.at(-1).urine = 0;
  assert.deepEqual(observations(usual, TODAY, 'cat'), [yellow]);
  assert.deepEqual(observations([{ log_date: TODAY, urine: 0, urine_count: 2 }], TODAY, 'dog'), []);
});

test('貓尿量明顯變少：黃色提醒；少一點點不提；狗不套用', () => {
  const yellow = { field: 'urine_count', level: 'yellow', text: '尿量明顯變少，今天聯絡醫院' };
  assert.deepEqual(observations(series('urine_count', [4, 4, 4, 2]), TODAY, 'cat'), [yellow]);
  assert.deepEqual(observations(series('urine_count', [3, 3, 3, 2]), TODAY, 'cat'), []);
  assert.deepEqual(observations(series('urine_count', [3, 3, 3, 0, null]), TODAY, 'cat'), [yellow]);
  assert.deepEqual(observations(series('urine_count', [3, 3, 3, 0]), TODAY, 'dog'), []);
});

test('真的比過兩天才能說沒有變化', () => {
  assert.deepEqual(steadyFields(series('water_ml', [100, 100, 100, 100, 95]), TODAY), ['喝水']);
  // 今天 0 ml、昨天沒記：沒有比較
  assert.deepEqual(steadyFields(series('water_ml', [100, 100, 100, null, 0]), TODAY), []);
  // 最近兩天都沒記
  assert.deepEqual(steadyFields(series('water_ml', [100, 100, 100, null, null]), TODAY), []);
  // 只有一天明顯不一樣
  assert.deepEqual(steadyFields(series('food_g', [50, 50, 50, 50, 0]), TODAY), []);
  assert.deepEqual(steadyFields([], TODAY), []);
});

test('只點「少」是量少，不是沒尿：貓黃色提醒，狗不提', () => {
  const yellow = { field: 'urine_count', level: 'yellow', text: '尿量明顯變少，今天聯絡醫院' };
  const log = [{ log_date: TODAY, ...buildPatch('urine', 'low', null) }];
  assert.deepEqual(observations(log, TODAY, 'cat'), [yellow]);
  assert.deepEqual(observations(log, TODAY, 'dog'), []);
  assert.deepEqual(observations(series('urine', [1, 1, 1, 0]), TODAY, 'cat'), [yellow]);
});

test('詳細數量填 0 才是沒尿，就算同時點了「少」', () => {
  const log = [{ log_date: TODAY, ...buildPatch('urine', 'low', parseAmount('urine', '0', '次')) }];
  assert.equal(observations(log, TODAY, 'cat')[0].level, 'red');
});

test('只點少中高的紀錄，不能拿次數的歷史來說沒有變化', () => {
  const logs = series('urine_count', [3, 3, 3, 3, 3, 3, null]);
  Object.assign(logs.at(-1), { urine: 0 });
  assert.deepEqual(observations(logs, TODAY, 'dog'), []);
  assert.deepEqual(steadyFields(logs, TODAY), []);
});

test('少中高只和少中高比，平常是最常出現的那一級', () => {
  assert.deepEqual(steadyFields(series('water', [1, 2, 1, 1, 1, 1]), TODAY), ['喝水']);
  // 平常是「高」，連兩天「中」就是變少
  assert.equal(observations(series('water', [2, 2, 2, 1, 1]), TODAY)[0].field, 'water_ml');
  assert.deepEqual(steadyFields(series('water', [2, 2, 2, 2, 1]), TODAY), []);
  // 三級各一次，沒有「平常」
  assert.deepEqual(steadyFields(series('water', [0, 1, 2, 1, 1]), TODAY), []);
  // 有數字的日子不算在少中高的歷史裡
  const mixed = series('water_ml', [100, 100, 100, null, null]).map((l, i) => ({ ...l, water: 1, water_ml: i < 3 ? l.water_ml : null }));
  assert.deepEqual(steadyFields(mixed, TODAY), []);
});

test('貓平常是「高」，點「中」不算尿量明顯變少；連兩天才給一般的比較', () => {
  assert.deepEqual(observations(series('urine', [2, 2, 2, 1]), TODAY, 'cat'), []);
  assert.deepEqual(observations(series('urine', [2, 2, 2, 1, null]), TODAY, 'cat'), []);
  const out = observations(series('urine', [2, 2, 2, 1, 1]), TODAY, 'cat');
  assert.equal(out.length, 1);
  assert.equal(out[0].level, undefined);
  assert.match(out[0].text, /這兩天小便比平常少/);
});
