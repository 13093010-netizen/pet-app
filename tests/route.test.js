import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, guard } from '../js/logic/route.js';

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

test('沒登入：開啟 App 先到評估，不用登入', () => {
  for (const name of ['home', 'start', 'pet', 'settings']) {
    assert.equal(guard(name, { loggedIn: false, booting: true }), '#/assess/0', name);
  }
});
test('沒登入：登入和評估畫面照常，其他畫面（例如登出後）回登入', () => {
  for (const name of ['auth', 'assess']) {
    for (const booting of [true, false]) assert.equal(guard(name, { loggedIn: false, booting }), null, name);
  }
  assert.equal(guard('home', { loggedIn: false }), '#/auth');
  assert.equal(guard('pet', { loggedIn: false }), '#/auth');
});
test('已登入：流程不變', () => {
  for (const booting of [true, false]) {
    assert.equal(guard('auth', { loggedIn: true, booting }), '#/home');
    for (const name of ['home', 'assess', 'pet']) assert.equal(guard(name, { loggedIn: true, booting }), null, name);
  }
});
