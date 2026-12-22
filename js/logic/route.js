// 網址 # 後面 → { name, params }
const LEGACY = { login: ['auth', 'login'], signup: ['auth', 'signup'] };

const decode = (s) => {
  try { return decodeURIComponent(s); } catch { return s; }
};

export function parseRoute(hash) {
  const path = String(hash ?? '').replace(/^#\/?/, '');
  // Supabase 導回網站時會把權杖或錯誤放在 # 後面
  if (/^[^/]*=/.test(path)) return { name: 'home', params: [] };
  let parts = path.split('/').filter(Boolean).map(decode);
  if (LEGACY[parts[0]]) parts = LEGACY[parts[0]];
  const [name = 'home', ...params] = parts;
  return { name, params };
}

const PUBLIC = new Set(['auth', 'assess']); // 不用登入就能看的畫面

// 回傳要改去的網址；null 代表可以直接看。booting 是 App 剛打開的那一次
export function guard(name, { loggedIn, booting = false }) {
  if (loggedIn) return name === 'auth' ? '#/home' : null;
  if (PUBLIC.has(name)) return null;
  return booting ? '#/assess/0' : '#/auth';
}
