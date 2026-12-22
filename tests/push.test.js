import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { subscribePush, unsubscribePush } from '../js/push.js';

function fakeEnv({ permission = 'granted', existing = null } = {}) {
  const calls = { asked: 0, subscribed: null };
  const sub = { toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => { calls.unsubscribed = true; } };
  const env = {
    Notification: { requestPermission: async () => { calls.asked += 1; return permission; } },
    PushManager: class {},
    navigator: { serviceWorker: {
      ready: Promise.resolve({ pushManager: {
        getSubscription: async () => (existing ? sub : null),
        subscribe: async (o) => { calls.subscribed = o; return sub; },
      } }),
      getRegistration: async () => ({ pushManager: { getSubscription: async () => sub } }),
    } },
  };
  return { env, calls };
}

test('沒有設定 VAPID 公鑰：回 false，不跳權限詢問', async () => {
  const { env, calls } = fakeEnv();
  assert.equal(await subscribePush({ key: '', env, save: async () => assert.fail('不該存') }), false);
  assert.equal(calls.asked, 0);
  const config = readFileSync(new URL('../config.js', import.meta.url), 'utf8');
  assert.match(config, /export const VAPID_PUBLIC_KEY = '';/);
});

test('拒絕通知或不支援：回 false', async () => {
  const { env } = fakeEnv({ permission: 'denied' });
  assert.equal(await subscribePush({ key: 'AQID', env, save: async () => assert.fail('不該存') }), false);
  assert.equal(await subscribePush({ key: 'AQID', env: { navigator: {} }, save: async () => {} }), false);
});

test('允許通知：訂閱並存起來', async () => {
  const { env, calls } = fakeEnv();
  const saved = [];
  assert.equal(await subscribePush({ key: 'AQID_-8', env, save: async (row) => saved.push(row) }), true);
  assert.deepEqual(saved, [{ endpoint: 'https://push.example/1', p256dh: 'p', auth: 'a' }]);
  assert.equal(calls.subscribed.userVisibleOnly, true);
  assert.deepEqual([...calls.subscribed.applicationServerKey], [1, 2, 3, 255, 239]);
});

test('存不進資料庫回 false；登出時取消訂閱', async () => {
  const { env, calls } = fakeEnv({ existing: true });
  assert.equal(await subscribePush({ key: 'AQID', env, save: async () => { throw new Error('x'); } }), false);
  await unsubscribePush(env);
  assert.equal(calls.unsubscribed, true);
});

function loadSw() {
  const handlers = {};
  const seen = { shown: [], opened: [], focused: 0, navigated: [] };
  const windows = [];
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    registration: { scope: 'https://x.github.io/pet-app/', showNotification: async (title, o) => seen.shown.push({ title, ...o }) },
    clients: { matchAll: async () => windows, openWindow: async (url) => seen.opened.push(url) },
  };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self, URL, caches: {}, location: {} });
  const fire = async (type, event) => { let p; handlers[type]({ ...event, waitUntil: (x) => { p = x; } }); await p; };
  return { fire, seen, windows };
}

test('service worker：收到推播顯示通知，壞資料也不會漏掉', async () => {
  const { fire, seen } = loadSw();
  await fire('push', { data: { json: () => ({ title: '小橘：餵早餐', body: '看看有沒有吃完', tag: 'r1' }) } });
  await fire('push', { data: { json: () => { throw new Error('bad'); } } });
  assert.equal(seen.shown[0].title, '小橘：餵早餐');
  assert.equal(seen.shown[0].body, '看看有沒有吃完');
  assert.equal(seen.shown[1].title, 'FurEver 毛孩安心指南');
});

test('service worker：點通知回到 App 主頁', async () => {
  const { fire, seen, windows } = loadSw();
  const click = { notification: { close() {}, data: { url: './#/home' } } };
  await fire('notificationclick', click);
  assert.deepEqual(seen.opened, ['https://x.github.io/pet-app/#/home']);
  windows.push({ url: 'https://x.github.io/pet-app/#/help', focus: async () => { seen.focused += 1; }, navigate: async (u) => seen.navigated.push(u) });
  await fire('notificationclick', click);
  assert.equal(seen.focused, 1);
  assert.equal(seen.opened.length, 1);
});
