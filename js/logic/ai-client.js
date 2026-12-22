// 呼叫 AI Edge Function。任何失敗都回傳 null，畫面就照規則燈號顯示。
// AI 只能把燈號往上調，合併交給 levels.js 的 mergeLevel。

import { AI_ENDPOINT, SUPABASE_KEY } from '../../config.js';
import { containsBanned } from './safety.js';

const LEVELS = ['green', 'yellow', 'red'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStrings = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string');

// 接受物件或純 JSON 字串；JSON 前後有多餘文字就當成沒有結果
export function parseAiResult(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!isObject(value) || !LEVELS.includes(value.level)) return null;
  const { level, reasons, todo, see_vet_if: seeVetIf } = value;
  const lists = [reasons, todo, seeVetIf];
  if (!lists.every(isStrings) || lists.flat().some(containsBanned)) return null;
  return { level, reasons, todo, seeVetIf };
}

// 送出請求並回傳 result；沒有端點、沒登入、逾時、出錯、僅規則都回傳 null
async function callAi(body, {
  fetchImpl = globalThis.fetch, endpoint = AI_ENDPOINT, token, timeoutMs = 8000,
} = {}) {
  if (!endpoint || !token) return null;
  const controller = new AbortController();
  let timer;
  // 就算 fetch 不理會中止訊號，也要在時限內放棄
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, timeoutMs);
  });
  const request = (async () => {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: SUPABASE_KEY },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.result ?? null;
  })();
  try {
    return await Promise.race([request, timeout]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function aiTriage(payload, opts) {
  return parseAiResult(await callAi({ ...payload, mode: 'triage' }, opts));
}

export async function aiChat(messages, opts) {
  const result = await callAi({ mode: 'chat', messages }, opts);
  if (result?.refused === true) return { refused: true };
  const text = result?.text;
  if (typeof text !== 'string' || !text.trim() || containsBanned(text)) return null;
  return { text };
}
