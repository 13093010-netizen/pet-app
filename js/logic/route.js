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

// 回傳要改去的網址；null 代表可以直接看。沒登入只看得到登入畫面
// hasPet 是 undefined 代表寵物資料還沒讀到，不據此換畫面
export function guard(name, { loggedIn, hasPet }) {
  if (!loggedIn) return name === 'auth' ? null : '#/auth';
  if (name === 'auth') return '#/home';
  return name === 'home' && hasPet === false ? '#/assess/1' : null;
}

// 登入或註冊後的第一個畫面。carried：剛把做完的評估存進帳號，接著建立檔案
export function landing({ hasPet, carried }) {
  if (hasPet) return '#/home';
  return carried ? '#/pet/new' : '#/assess/1';
}
