// 畫面模組不碰 DOM 就能產生 HTML
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { S } from '../js/state.js';

const load = (n) => import(`../js/views/${n}.js`);

test('五個分頁有標題與底部選單，目前分頁有標示', async () => {
  for (const [name, title] of [['home', '主頁'], ['shop', '商店'], ['help', '求助'], ['review', '回顧'], ['settings', '個人設定']]) {
    const html = await (await load(name)).view();
    assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`), name);
    assert.match(html, new RegExp(`href="#/${name}"[^>]*aria-current="page"`), name);
    assert.deepEqual([...html.matchAll(/class="nav__item[^"]*" href="(#\/\w+)"/g)].map((m) => m[1]),
      ['#/home', '#/shop', '#/help', '#/review', '#/settings']);
  }
});

test('啟動畫面與開始畫面', async () => {
  const splash = await (await load('splash')).view();
  assert.match(splash, /毛孩安心指南/);
  assert.match(splash, /aria-label="FurEver"/);

  const start = await load('start');
  S.pet = null;
  assert.match(await start.view(), /href="#\/assess\/1"/);
  S.pet = { name: '<小橘>', adopted_on: '2026-12-08' };
  const html = await start.view();
  assert.match(html, /你和&lt;小橘&gt;的相遇/);
  assert.match(html, /2026 年 12 月 8 日/);
  assert.match(html, /href="#\/home"[^>]*>開始</);
  S.pet = null;
});

test('登入三個畫面照設計稿的字', async () => {
  const auth = await load('auth');
  const gate = await auth.view();
  assert.match(gate, /href="#\/auth\/login"[^>]*>登入</);
  assert.match(gate, /href="#\/auth\/signup"[^>]*>註冊</);
  const login = await auth.view('login');
  for (const t of ['>Email<', '>Passord<', 'Remeber me', 'Forget password', '>Continue<', 'or Continue with']) assert.ok(login.includes(t), t);
  const signup = await auth.view('signup');
  assert.ok(signup.includes('Repeat passord'));
  assert.ok(!signup.includes('Remeber me'));
});

test('service worker 預先快取所有模組與樣式', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const sw = readFileSync(`${root}sw.js`, 'utf8');
  const files = ['js', 'css'].flatMap((d) => readdirSync(root + d, { recursive: true })
    .filter((f) => /\.(js|css)$/.test(f)).map((f) => `./${d}/${f}`));
  assert.deepEqual(files.filter((f) => !sw.includes(`'${f}'`)), []);
});
