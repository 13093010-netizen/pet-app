import test from 'node:test';
import assert from 'node:assert/strict';
import { authStorage, REMEMBER_KEY } from '../js/logic/auth-storage.js';

const mem = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('預設與勾選記住我：存在 localStorage', () => {
  const local = mem(), session = mem();
  authStorage(local, session).setItem('t', '1');
  assert.equal(local.getItem('t'), '1');
  assert.equal(session.getItem('t'), null);
});
test('沒勾記住我：只存在 sessionStorage，舊的長期登入會清掉', () => {
  const local = mem(), session = mem();
  local.setItem('t', 'old');
  local.setItem(REMEMBER_KEY, '0');
  const s = authStorage(local, session);
  s.setItem('t', 'new');
  assert.equal(local.getItem('t'), null);
  assert.equal(s.getItem('t'), 'new');
  s.removeItem('t');
  assert.equal(s.getItem('t'), null);
});
test('儲存空間丟錯時不會壞掉', () => {
  const boom = () => { throw new Error('private mode'); };
  const bad = { getItem: boom, setItem: boom, removeItem: boom };
  const s = authStorage(bad, bad);
  s.setItem('t', '1');
  assert.equal(s.getItem('t'), '1');
  s.removeItem('t');
  assert.equal(s.getItem('t'), null);
});
