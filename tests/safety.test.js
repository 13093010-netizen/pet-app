import test from 'node:test';
import assert from 'node:assert/strict';
import { BANNED, containsBanned, COST_NOTE } from '../js/logic/safety.js';

test('禁用字清單與就醫費用說明', () => {
  assert.deepEqual(BANNED, ['診斷', '確診', '沒事', '不用看醫生']);
  assert.equal(COST_NOTE, '實際費用依醫院而定');
});

test('含禁用字的文字會被抓到', () => {
  assert.equal(containsBanned('應該沒事'), true);
  for (const word of BANNED) assert.equal(containsBanned(`前文${word}後文`), true);
});

test('允許的文字不會被擋', () => {
  assert.equal(containsBanned('目前的狀況可以先觀察'), false);
  assert.equal(containsBanned(''), false);
});

test('非字串輸入回傳 false，不丟錯', () => {
  for (const value of [null, undefined, 42]) assert.equal(containsBanned(value), false);
});
