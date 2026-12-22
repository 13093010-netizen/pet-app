// 「記住我」：沒勾的話，登入狀態只留到瀏覽器（或 App）關掉為止
export const REMEMBER_KEY = 'rememberMe';

// local、session 是 localStorage 和 sessionStorage；私密模式丟錯時改存在記憶體
export function authStorage(local, session) {
  const memory = new Map();
  const attempt = (fn) => {
    try { return fn(); } catch { return undefined; }
  };
  return {
    getItem: (key) => attempt(() => session.getItem(key)) ?? attempt(() => local.getItem(key)) ?? memory.get(key) ?? null,
    setItem(key, value) {
      const temporary = attempt(() => local.getItem(REMEMBER_KEY)) === '0';
      const [to, from] = temporary ? [session, local] : [local, session];
      attempt(() => from.removeItem(key));
      try { to.setItem(key, value); memory.delete(key); } catch { memory.set(key, value); }
    },
    removeItem(key) {
      memory.delete(key);
      attempt(() => local.removeItem(key));
      attempt(() => session.removeItem(key));
    },
  };
}
