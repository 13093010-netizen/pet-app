-- =========================================================
-- 005：推播排程。可以重複執行。
-- 執行前：
--   1. 部署 Edge Function send-push（關掉 JWT 驗證），設定 secrets
--      VAPID_PUBLIC_KEY、VAPID_PRIVATE_KEY、VAPID_SUBJECT、CRON_SECRET
--   2. 在 SQL Editor 跑一次（密鑰換成和 CRON_SECRET 一樣的值，不要存進 repo）：
--      select vault.create_secret('<CRON_SECRET>', 'cron_secret');
-- =========================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 送過的推播（同一個提醒、同一天、同一時間只送一次）。只有伺服器能讀寫
create table if not exists public.push_log (
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  sent_on     date not null,
  remind_time time not null,
  sent_at     timestamptz not null default now(),
  primary key (reminder_id, sent_on, remind_time)
);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'send-push';

select cron.schedule('send-push', '*/5 * * * *', $job$
  select net.http_post(
    url     := 'https://qrgfnsiptdvynistjjqt.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body    := '{}'::jsonb
  );
$job$);
