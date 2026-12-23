import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, guard, landing } from '../js/logic/route.js';

const is = (hash, name, params = []) => assert.deepEqual(parseRoute(hash), { name, params });

test('空白網址回主頁', () => {
  for (const h of ['', '#', '#/', undefined]) is(h, 'home');
});
test('名稱與參數', () => {
  is('#/shop', 'shop');
  is('#/auth', 'auth');
  is('#/auth/login', 'auth', ['login']);
  is('#/assess/3', 'assess', ['3']);
  is('#/record/food_g/', 'record', ['food_g']);
});
test('舊的登入網址導到新的登入頁', () => {
  is('#/login', 'auth', ['login']);
  is('#/signup', 'auth', ['signup']);
});
test('Supabase 導回的權杖或錯誤片段當成主頁', () => {
  is('#access_token=abc.def&type=signup', 'home');
  is('#error=access_denied&error_description=x/y', 'home');
});
test('壞掉的百分比編碼不會丟錯', () => {
  is('#/record/%E0%A4%A', 'record', ['%E0%A4%A']);
});

test('沒登入：開啟 App（空白網址）到登入畫面', () => {
  assert.equal(guard(parseRoute('').name, { loggedIn: false }), '#/auth');
});
test('沒登入：只有登入畫面能看，評估和其他畫面都回登入', () => {
  assert.equal(guard('auth', { loggedIn: false }), null);
  for (const name of ['assess', 'home', 'start', 'pet', 'settings']) assert.equal(guard(name, { loggedIn: false }), '#/auth', name);
});
test('已登入、沒有寵物：開啟 App 或登入後先做評估', () => {
  assert.equal(guard('home', { loggedIn: true, hasPet: false }), '#/assess/1');
  assert.equal(landing({ hasPet: false, carried: false }), '#/assess/1');
  for (const name of ['assess', 'pet', 'settings']) assert.equal(guard(name, { loggedIn: true, hasPet: false }), null, name);
});
test('已登入：有寵物到主頁；帶上做完的評估就去建立檔案', () => {
  assert.equal(landing({ hasPet: true, carried: false }), '#/home');
  assert.equal(landing({ hasPet: true, carried: true }), '#/home');
  assert.equal(landing({ hasPet: false, carried: true }), '#/pet/new');
  assert.equal(guard('auth', { loggedIn: true, hasPet: true }), '#/home');
  for (const name of ['home', 'assess', 'pet']) assert.equal(guard(name, { loggedIn: true, hasPet: true }), null, name);
});
test('寵物資料讀不到時，不當成沒有寵物', () => {
  assert.equal(guard('home', { loggedIn: true }), null);
});
