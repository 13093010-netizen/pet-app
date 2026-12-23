import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trendSeries, trendDays, trendSummary } from '../js/logic/trend.js';

const today = '2026-12-23';
const logs = [
  { log_date: '2026-12-23', water_ml: 40, urine: 0, note: '體重 4.2 kg' },
  { log_date: '2026-12-17', water: 2 },
  { log_date: '2026-12-16', water_ml: 0 },
  { log_date: '2026-11-01', water_ml: 20, note: '體重 3.9 kg' },
  { log_date: '2026-12-24', water_ml: 99 },
  { log_date: '2026-12-20' },
];

test('trendSeries：由舊到新，有數字用數字，沒有用少中高 1/2/3，不含沒記和未來', () => {
  assert.deepEqual(trendSeries(logs, 'water', 'all', today), [
    { date: '2026-11-01', value: 20, isLevel: false },
    { date: '2026-12-16', value: 0, isLevel: false },
    { date: '2026-12-17', value: 3, isLevel: true },
    { date: '2026-12-23', value: 40, isLevel: false },
  ]);
  assert.deepEqual(trendSeries(logs, 'urine', 'all', today), [{ date: '2026-12-23', value: 1, isLevel: true }]);
  assert.deepEqual(trendSeries(logs, 'weight', 'all', today).map((p) => p.value), [3.9, 4.2]);
});

test('trendSeries：7 天含今天、30 天', () => {
  assert.deepEqual(trendSeries(logs, 'water', '7', today).map((p) => p.date), ['2026-12-17', '2026-12-23']);
  assert.equal(trendSeries(logs, 'water', '30', today).length, 3);
  assert.deepEqual(trendSeries([], 'food', 'all', today), []);
});

test('trendDays：每天一格，全部從第一筆到今天', () => {
  assert.equal(trendDays([], '7', today).length, 7);
  const days = trendDays(trendSeries(logs, 'water', 'all', today), 'all', today);
  assert.deepEqual([days[0], days.at(-1), days.length], ['2026-11-01', today, 53]);
  assert.deepEqual(trendDays([], 'all', today), []);
});

test('trendSummary：平均只算數字；全是少中高才平均級別', () => {
  const s = trendSummary(trendSeries(logs, 'water', 'all', today));
  assert.deepEqual([s.average, s.isLevel, s.latest.value], [20, false, 40]);
  const l = trendSummary(trendSeries(logs, 'urine', 'all', today));
  assert.deepEqual([l.average, l.isLevel], [1, true]);
  assert.equal(trendSummary([]), null);
});

test('趨勢頁：空狀態連到首頁；少中高另外畫並附圖例；清單新到舊；不連到記錄面板', async () => {
  const { trendHtml } = await import('../js/views/trend.js');
  const empty = trendHtml('food', [], 'all', today);
  assert.ok(empty.includes('href="#/home">還沒有紀錄，到首頁記錄第一筆'));
  const html = trendHtml('water', logs, 'all', today);
  for (const t of ['單位：ml', '1 少・2 中・3 高', '3（高）', '20 ml', 'href="#/trend/water/7"']) assert.ok(html.includes(t), t);
  assert.ok(html.indexOf('12/23（') < html.indexOf('11/1（'));
  assert.ok(!html.includes('#/record/'));
  assert.ok(trendHtml('food', [{ log_date: '2026-11-01', food_g: 1 }], '7', today).includes('這段時間沒有紀錄'));
});
