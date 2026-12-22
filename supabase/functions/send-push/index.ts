// 由 pg_cron 每 5 分鐘呼叫：找出到時間的提醒，用 Web Push 送到使用者的手機。
// 需要的 secrets：VAPID_PUBLIC_KEY、VAPID_PRIVATE_KEY、VAPID_SUBJECT（mailto:...）、CRON_SECRET
// 部署時要關掉 JWT 驗證（--no-verify-jwt），改用 x-cron-secret 驗證。
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';
import { pushDate, taipeiNow } from '../_shared/due.js';

const env = (name: string) => Deno.env.get(name) ?? '';

Deno.serve(async (req: Request) => {
  const secret = env('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 401 });

  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
  const now = taipeiNow();

  const { data: reminders, error } = await sb.from('reminders')
    .select('id, owner_id, title, look, freq, next_date, remind_time, enabled, alarm, last_done, pets(name)')
    .eq('enabled', true).eq('alarm', true).not('remind_time', 'is', null).lte('next_date', now.today);
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0;
  for (const r of reminders ?? []) {
    const day = pushDate(r, now);
    if (!day) continue;
    const { data: subs } = await sb.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', r.owner_id);
    if (!subs?.length) continue;

    // 先佔位：重複呼叫時主鍵衝突，同一個提醒一天只送一次
    const claim = { reminder_id: r.id, sent_on: day, remind_time: r.remind_time };
    const { error: taken } = await sb.from('push_log').insert(claim);
    if (taken) continue;

    const pet = (r as { pets?: { name?: string } }).pets?.name;
    const payload = JSON.stringify({ title: pet ? `${pet}：${r.title}` : r.title, body: r.look || '提醒時間到了', tag: r.id, url: './#/home' });
    let ok = 0;
    for (const s of subs) {
      if (!s.endpoint.startsWith('https://')) continue;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
        ok += 1;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await sb.from('push_subscriptions').delete().eq('id', s.id); // 訂閱已失效
        else console.error(status, String(err));
      }
    }
    if (ok) sent += ok;
    else await sb.from('push_log').delete().match(claim); // 全部失敗，下一次排程再試
  }
  return Response.json({ sent });
});
