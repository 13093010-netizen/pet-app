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

test('標了 advice-screen 的畫面都呼叫 disclaimer()', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const dir = new URL('../js/views/', import.meta.url);
  const marked = readdirSync(dir).filter((f) => /^\/\/ advice-screen/m.test(readFileSync(new URL(f, dir), 'utf8')));
  for (const f of ['chat.js', 'help.js', 'result.js', 'struggle.js']) assert.ok(marked.includes(f), f);
  for (const f of marked) assert.ok(readFileSync(new URL(f, dir), 'utf8').includes('disclaimer()'), f);
});
