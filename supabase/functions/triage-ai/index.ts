// Edge Function：驗證登入 → 檢查每日用量 → 呼叫 AI（有 GEMINI_API_KEY 用 Gemini 免費額度，否則用 Claude）→ 過濾後回傳。
// 回應：{ result } 或 { rulesOnly: true, reason: 'quota'|'timeout'|'banned'|'error' }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  GEMINI_MODEL, MODEL, readReply, systemPrompt, TIMEOUT_MS, toGemini, toRequest,
} from '../_shared/ai.ts';
import type { Message, Mode } from '../_shared/ai.ts';

// 身分靠 Authorization 標頭而不是 cookie，開放任何來源不會讓別人借用登入狀態
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

type Reason = 'quota' | 'timeout' | 'banned' | 'error';
const rulesOnly = (reason: Reason, status = 200) => json({ rulesOnly: true, reason }, status);

async function askClaude(apiKey: string, mode: Mode, messages: Message[]) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1000, system: systemPrompt(mode), messages }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error('anthropic status', res.status);
      return rulesOnly('error');
    }
    const data = await res.json();
    const text = (data.content ?? [])
      .filter((block: { type: string }) => block.type === 'text')
      .map((block: { text: string }) => block.text)
      .join('');
    const reply = readReply(mode, text);
    return 'result' in reply ? json(reply) : rulesOnly(reply.reason);
  } catch (error) {
    if (controller.signal.aborted) return rulesOnly('timeout');
    console.error('anthropic call failed', error);
    return rulesOnly('error');
  } finally {
    clearTimeout(timer);
  }
}

// Google Gemini（AI Studio 免費額度）。回覆一樣經過 readReply 檢查格式和禁用字
async function askGemini(apiKey: string, model: string, mode: Mode, messages: Message[]) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const call = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify(toGemini(mode, messages)),
      signal: controller.signal,
    });
    let res = await call();
    // 免費額度偶爾回 503（伺服器忙），等一下再試一次；仍在同一個 8 秒逾時內
    if (res.status === 503) {
      await res.body?.cancel();
      await new Promise((r) => setTimeout(r, 600));
      res = await call();
    }
    if (!res.ok) {
      // Google 的錯誤說明（不含金鑰），方便找原因
      console.error('gemini status', res.status, (await res.text().catch(() => '')).slice(0, 300));
      return rulesOnly(res.status === 429 ? 'quota' : 'error');
    }
    const data = await res.json();
    const candidate = data.candidates?.[0];
    // 思考用的部分（thought）不算回答
    const text = (candidate?.content?.parts ?? [])
      .filter((part: { thought?: boolean }) => !part.thought)
      .map((part: { text?: string }) => part.text ?? '')
      .join('');
    const reply = readReply(mode, text);
    // 只記錄結束原因和長度，不記錄內容
    if (!('result' in reply)) console.error('gemini reply rejected', reply.reason, candidate?.finishReason, text.length);
    return 'result' in reply ? json(reply) : rulesOnly(reply.reason);
  } catch (error) {
    if (controller.signal.aborted) return rulesOnly('timeout');
    console.error('gemini call failed', error);
    return rulesOnly('error');
  } finally {
    clearTimeout(timer);
  }
}

async function handle(req: Request) {
  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!(geminiKey || apiKey) || !url || !anonKey) return rulesOnly('error', 500);

  const authorization = req.headers.get('Authorization') ?? '';
  const token = authorization.replace(/^Bearer\s+/i, '');
  if (!token) return rulesOnly('error', 401);

  // 用使用者自己的 JWT 存取資料庫，claim_ai_use() 只會算到本人的次數
  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return rulesOnly('error', 401);

  // 先檢查內容，格式不對的請求不扣次數
  const request = toRequest(await req.json().catch(() => null));
  if (!request) return rulesOnly('error', 400);

  // 檢查上限和記一筆在資料庫裡一次完成；記不了用量就不呼叫 AI
  const { data: claimed, error: claimError } = await supabase.rpc('claim_ai_use', { p_mode: request.mode });
  if (claimError) return rulesOnly('error');
  if (claimed !== true) return rulesOnly('quota');

  if (geminiKey) {
    const model = Deno.env.get('GEMINI_MODEL') || GEMINI_MODEL;
    return await askGemini(geminiKey, model, request.mode, request.messages);
  }
  return await askClaude(apiKey!, request.mode, request.messages);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return rulesOnly('error', 405);
  try {
    return await handle(req);
  } catch (error) {
    console.error('triage-ai failed', error);
    return rulesOnly('error', 500);
  }
});
