import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCard, HOSPITAL_URL, doctorSummary } from '../js/logic/result.js';

const base = { reasons: ['規則原因'], todo: ['規則建議'], seeVetIf: [] };
const ai = (level) => ({ level, reasons: ['AI 原因'], todo: ['AI 建議'], seeVetIf: ['AI 條件'] });

test('綠燈標題固定，就醫條件不是空的', () => {
  const card = buildCard({ ...base, ruleLevel: 'green', ai: null });
  assert.equal(card.title, '目前的狀況可以先觀察');
  assert.ok(card.seeVetIf.length > 0);
});

test('沒有 AI 與次數用完的註記', () => {
  assert.equal(buildCard({ ...base, ruleLevel: 'green', ai: null }).aiNote, '本次僅依規則判斷');
  assert.equal(buildCard({ ...base, ruleLevel: 'green', ai: { quotaExceeded: true } }).aiNote, '今天的 AI 次數已用完，本次僅依規則判斷');
  assert.equal(buildCard({ ...base, ruleLevel: 'green', ai: ai('green') }).aiNote, null);
});

test('AI 只能往上調；較低那一邊的原因和建議不顯示', () => {
  const up = buildCard({ ...base, ruleLevel: 'green', ai: ai('red') });
  assert.equal(up.level, 'red');
  assert.deepEqual(up.reasons, ['AI 原因']);
  assert.ok(!up.todo.includes('規則建議') && up.todo.includes('AI 建議'));
  const down = buildCard({ ...base, ruleLevel: 'yellow', ai: ai('green') });
  assert.equal(down.level, 'yellow');
  assert.ok(!down.reasons.includes('AI 原因') && !down.todo.includes('AI 建議'));
  assert.ok(down.seeVetIf.includes('AI 條件'));
});

test('規則查不到：至少黃燈', () => {
  const card = buildCard({ ...base, ruleLevel: null, ai: ai('green') });
  assert.equal(card.level, 'yellow');
  assert.deepEqual(card.reasons, ['規則原因']);
});

test('醫院搜尋網址', () => {
  assert.equal(HOSPITAL_URL, 'https://www.google.com/maps/search/24小時動物醫院');
});

test('跟醫生說的重點', () => {
  const text = doctorSummary({
    pet: { name: '小橘', species: 'cat', weight_kg: 4.2 },
    card: buildCard({ ...base, ruleLevel: 'yellow', ai: null }),
    description: '一直吐', answers: [{ q: '多久了？', a: '1–2 天' }],
    logs: [{ log_date: '2026-12-21', food_g: 20, urine_count: 1 }],
  });
  for (const part of ['小橘', '4.2 公斤', '一直吐', '多久了？1–2 天', '12/21', '20 g']) assert.ok(text.includes(part), part);
});

test('燈號顏色與文字對比至少 4.5', () => {
  const css = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  const hex = (name) => css.match(new RegExp(`--${name}: (#[0-9A-Fa-f]{6})`))[1];
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const [bg, fg] of [['level-green', 'white'], ['level-red', 'white'], ['level-yellow', 'ink']]) {
    assert.ok(ratio(hex(bg), hex(fg)) >= 4.5, bg);
  }
});
