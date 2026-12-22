import test from 'node:test';
import assert from 'node:assert/strict';
import { levelFromState, levelFromTriage, mergeLevel } from '../js/logic/levels.js';

test('levelFromState 對應舊狀態', () => {
  const cases = { calm: 'green', watch: 'green', vet: 'yellow', urgent: 'red', none: null };
  for (const [state, level] of Object.entries(cases)) assert.equal(levelFromState(state), level, state);
});

test('levelFromTriage 對應 0/1/2', () => {
  assert.equal(levelFromTriage(0), 'green');
  assert.equal(levelFromTriage(1), 'yellow');
  assert.equal(levelFromTriage(2), 'red');
});

test('mergeLevel：AI 只能升級；規則無資料時以黃燈為底', () => {
  const cases = [
    ['green', 'yellow', 'yellow'],
    ['yellow', 'green', 'yellow'],
    [null, 'green', 'yellow'],
    [null, null, 'yellow'],
    ['red', 'green', 'red'],
    ['green', null, 'green'],
    ['yellow', 'red', 'red'],
    [null, 'red', 'red'],
  ];
  for (const [rule, ai, want] of cases) assert.equal(mergeLevel(rule, ai), want, `${rule} + ${ai}`);
});

test('mergeLevel：不認得的值一律當作沒有結果', () => {
  assert.equal(mergeLevel('none', null), 'yellow');
  assert.equal(mergeLevel(undefined, 'green'), 'yellow');
  assert.equal(mergeLevel('green', 'orange'), 'green');
});
