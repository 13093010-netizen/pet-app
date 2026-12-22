// 裝備中的外觀：每一類一個，記在這支手機（分帳號）。store 是 util.store
const CATEGORIES = ['sticker', 'frame', 'theme'];

export const categoryOf = (id) => CATEGORIES.find((c) => String(id).startsWith(`${c}-`)) ?? null;

const keyOf = (userId) => `equipped:${userId}`;

export function loadEquipped(store, userId) {
  try {
    const value = JSON.parse(store(keyOf(userId)) ?? '{}');
    return Object.fromEntries(CATEGORIES.filter((c) => typeof value[c] === 'string' && categoryOf(value[c]) === c).map((c) => [c, value[c]]));
  } catch {
    return {};
  }
}

// 換上；已經在用就取下。回傳換完之後是否在用
export function toggleEquipped(store, userId, id) {
  const category = categoryOf(id);
  if (!category) return false;
  const equipped = loadEquipped(store, userId);
  const on = equipped[category] !== id;
  if (on) equipped[category] = id;
  else delete equipped[category];
  store(keyOf(userId), JSON.stringify(equipped));
  return on;
}
