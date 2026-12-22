// Edge Function：驗證登入 → 檢查每日用量 → 呼叫 Claude → 過濾後回傳。
// 回應：{ result } 或 { rulesOnly: true, reason: 'quota'|'timeout'|'banned'|'error' }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  isOverQuota, MODEL, readReply, startOfTaipeiDay, systemPrompt, TIMEOUT_MS, toRequest,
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

async function handle(req: Request) {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!apiKey || !url || !anonKey) return rulesOnly('error', 500);

  const authorization = req.headers.get('Authorization') ?? '';
  const token = authorization.replace(/^Bearer\s+/i, '');
  if (!token) return rulesOnly('error', 401);

  // 用使用者自己的 JWT 存取資料庫，ai_usage 的 RLS 照常生效
  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return rulesOnly('error', 401);

  // 先檢查內容，格式不對的請求不扣次數
  const request = toRequest(await req.json().catch(() => null));
  if (!request) return rulesOnly('error', 400);

  const { count, error: countError } = await supabase
    .from('ai_usage')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('used_at', startOfTaipeiDay(new Date()));
  if (countError || count === null) return rulesOnly('error');
  if (isOverQuota(count)) return rulesOnly('quota');

  // 記不了用量就不呼叫 AI
  const { error: insertError } = await supabase.from('ai_usage').insert({ user_id: user.id, mode: request.mode });
  if (insertError) return rulesOnly('error');

  return await askClaude(apiKey, request.mode, request.messages);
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
