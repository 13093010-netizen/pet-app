// Web Push 訂閱。回 false 代表這支手機收不到推播，提醒仍顯示在主頁
import { VAPID_PUBLIC_KEY } from '../config.js';

const toBytes = (base64url) => Uint8Array.from(atob(base64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function saveToDb(row) {
  const db = await import('./db.js');
  await db.savePushSubscription(row);
}

// 要在按鈕點擊裡呼叫：iPhone 只在使用者操作時才會跳出權限詢問
export async function subscribePush({ key = VAPID_PUBLIC_KEY, env = globalThis, save = saveToDb } = {}) {
  const { Notification, PushManager, navigator } = env;
  if (!key || !Notification || !PushManager || !navigator?.serviceWorker) return false;
  try {
    if (await Notification.requestPermission() !== 'granted') return false;
    const { pushManager } = await navigator.serviceWorker.ready;
    const sub = await pushManager.getSubscription()
      || await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
    const { endpoint, keys } = sub.toJSON();
    await save({ endpoint, p256dh: keys.p256dh, auth: keys.auth });
    return true;
  } catch (err) {
    console.error(err);
    return false;
  }
}

// 登出時取消，這支手機才不會繼續收到上一個帳號的提醒
export async function unsubscribePush(env = globalThis) {
  try {
    const reg = await env.navigator?.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    await sub?.unsubscribe();
  } catch (err) {
    console.error(err);
  }
}
