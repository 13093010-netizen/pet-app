-- =========================================================
-- 004：competition-v2 的資料庫擴充
-- 使用方式：Supabase → SQL Editor → New query → 整段貼上 → Run
-- 需要先跑過 schema.sql（新專案）。可以重複執行，不會出錯。
-- =========================================================

-- 0. 心情自評：記錄是第幾天量的（0、7、14、21、30）-----------
alter table public.mood_checkins add column if not exists day smallint check (day is null or day in (0, 7, 14, 21, 30));
alter table public.mood_checkins add column if not exists want_quit  boolean;
alter table public.mood_checkins add column if not exists knows_next boolean;

-- 1. 飼主承諾（每隻寵物一筆，記錄勾選時間）------------------
create table if not exists public.commitments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id      uuid not null unique references public.pets (id) on delete cascade,
  items       text[] not null default '{}',
  checked_at  timestamptz not null default now()
);

-- 2. 緊急照顧人（每個帳號一位）------------------------------
create table if not exists public.emergency_contacts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 30),
  phone       text not null check (char_length(phone) between 1 and 30),
  created_at  timestamptz not null default now()
);

-- 3. 完成的每日任務 ------------------------------------------
create table if not exists public.daily_tasks_done (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id      uuid not null references public.pets (id) on delete cascade,
  day         smallint not null check (day between 1 and 30),
  idx         smallint not null check (idx between 0 and 2),   -- 每天最多 3 個任務
  done_at     timestamptz not null default now(),
  unique (pet_id, day, idx)
);

-- 4. 推播訂閱 ------------------------------------------------
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, endpoint)
);

-- 5. AI 使用次數（每次呼叫一筆）------------------------------
create table if not exists public.ai_usage (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode        text not null check (mode in ('triage', 'chat')),
  used_at     timestamptz not null default now()
);
create index if not exists ai_usage_user_idx on public.ai_usage (user_id, used_at desc);

-- 6. 同意紀錄 ------------------------------------------------
create table if not exists public.consents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (char_length(kind) between 1 and 30),
  granted     boolean not null,
  updated_at  timestamptz not null default now(),
  unique (user_id, kind)
);

-- 7. 點數帳本（正數＝得到，負數＝花掉）------------------------
create table if not exists public.points_ledger (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  delta       integer not null check (delta <> 0),
  reason      text not null check (char_length(reason) between 1 and 60),
  created_at  timestamptz not null default now()
);
create index if not exists points_ledger_user_idx on public.points_ledger (user_id);

-- 8. 捐贈進度（全體共用的一筆；user_id 保持空白，不公開誰捐的）
create table if not exists public.donation_progress (
  id          smallint primary key default 1 check (id = 1),
  user_id     uuid default auth.uid() references auth.users (id) on delete set null,
  total       bigint not null default 0 check (total >= 0),
  updated_at  timestamptz not null default now()
);
insert into public.donation_progress (id, user_id) values (1, null) on conflict (id) do nothing;

-- =========================================================
-- 權限（Row Level Security）
-- =========================================================
alter table public.commitments        enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.daily_tasks_done   enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.ai_usage           enable row level security;
alter table public.consents           enable row level security;
alter table public.points_ledger      enable row level security;
alter table public.donation_progress  enable row level security;

drop policy if exists "own commitments" on public.commitments;
create policy "own commitments" on public.commitments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid()))
  );

drop policy if exists "own emergency contacts" on public.emergency_contacts;
create policy "own emergency contacts" on public.emergency_contacts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 完成任務只能讀；寫入一律走 award_task_points()（避免假造任務換點數）
drop policy if exists "own tasks done" on public.daily_tasks_done;
drop policy if exists "read own tasks done" on public.daily_tasks_done;
create policy "read own tasks done" on public.daily_tasks_done
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own consents" on public.consents;
create policy "own consents" on public.consents
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ai_usage 只能讀；寫入一律走 claim_ai_use()（避免繞過每日上限或重置次數）
drop policy if exists "read own ai usage" on public.ai_usage;
create policy "read own ai usage" on public.ai_usage
  for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "add own ai usage" on public.ai_usage;
revoke insert, update, delete on public.ai_usage from anon, authenticated;

-- 點數帳本只能讀；加點和扣點一律走下面的函式
drop policy if exists "add own points" on public.points_ledger;
drop policy if exists "read own points" on public.points_ledger;
create policy "read own points" on public.points_ledger
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 捐贈進度：大家都能看，只能透過 donate_points() 寫入（不開任何寫入 policy）
drop policy if exists "read donation progress" on public.donation_progress;
create policy "read donation progress" on public.donation_progress
  for select to anon, authenticated
  using (true);

-- =========================================================
-- 函式
-- =========================================================

-- 完成每日任務：記錄任務並加 10 點；同一隻寵物同一天同一項只算一次
-- 回傳這次加了幾點（10 或 0）
create or replace function public.award_task_points(p_pet uuid, p_day int, p_idx int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if not exists (select 1 from public.pets p where p.id = p_pet and p.owner_id = uid) then
    raise exception 'not your pet';
  end if;
  if p_day is null or p_day not between 1 and 30 or p_idx is null or p_idx not between 0 and 2 then
    raise exception 'invalid task';
  end if;

  insert into public.daily_tasks_done (user_id, pet_id, day, idx)
    values (uid, p_pet, p_day, p_idx)
    on conflict (pet_id, day, idx) do nothing;
  if not found then
    return 0;
  end if;

  insert into public.points_ledger (user_id, delta, reason) values (uid, 10, 'task');
  return 10;
end;
$$;

-- 投入點數：扣自己的點數、加到共同進度，回傳最新的共同進度
create or replace function public.donate_points(n int)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid     uuid := auth.uid();
  balance bigint;
  new_total bigint;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if n is null or n <= 0 then
    raise exception 'points must be positive';
  end if;

  -- 同一個人同時送出兩次時排隊，避免點數扣成負的
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  select coalesce(sum(delta), 0) into balance from public.points_ledger where user_id = uid;
  if balance < n then
    raise exception 'not enough points';
  end if;

  insert into public.points_ledger (user_id, delta, reason) values (uid, -n, 'donate');
  update public.donation_progress set total = total + n, updated_at = now()
    where id = 1
    returning total into new_total;
  return new_total;
end;
$$;

-- 兌換外觀：點數夠才扣，回傳剩下的點數
create or replace function public.redeem_cosmetic(item text, cost int)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid     uuid := auth.uid();
  balance bigint;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if item is null or char_length(item) not between 1 and 40 then
    raise exception 'invalid item';
  end if;
  if cost is null or cost <= 0 then
    raise exception 'cost must be positive';
  end if;

  -- 和 donate_points 共用同一把鎖
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  select coalesce(sum(delta), 0) into balance from public.points_ledger where user_id = uid;
  if balance < cost then
    raise exception 'not enough points';
  end if;

  insert into public.points_ledger (user_id, delta, reason) values (uid, -cost, 'redeem:' || item);
  return balance - cost;
end;
$$;

-- 使用一次 AI：今天（台灣時間）不到 20 次就記一筆並回傳 true，否則回傳 false
create or replace function public.claim_ai_use(p_mode text default 'triage')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid  uuid := auth.uid();
  used bigint;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  -- 同一個人同時送出多次時排隊，計數和新增才不會被插隊
  perform pg_advisory_xact_lock(hashtext(uid::text));

  select count(*) into used from public.ai_usage
    where user_id = uid
      and used_at >= date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';
  if used >= 20 then
    return false;
  end if;

  insert into public.ai_usage (user_id, mode) values (uid, p_mode);
  return true;
end;
$$;

-- 成效統計：每個測量日的平均分數與人數；不滿 5 位填答者的日子不回傳
drop function if exists public.mood_stats();
create function public.mood_stats()
returns table (day smallint, avg_mood numeric, n bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select m.day, round(avg(m.mood), 2), count(distinct m.owner_id)
  from public.mood_checkins m
  where m.day is not null
  group by m.day
  having count(distinct m.owner_id) >= 5
  order by m.day;
$$;

revoke all on function public.award_task_points(uuid, int, int) from public, anon;
revoke all on function public.redeem_cosmetic(text, int) from public, anon;
revoke all on function public.donate_points(int) from public, anon;
revoke all on function public.mood_stats() from public, anon;
revoke all on function public.claim_ai_use(text) from public, anon;
grant execute on function public.award_task_points(uuid, int, int) to authenticated;
grant execute on function public.redeem_cosmetic(text, int) to authenticated;
grant execute on function public.donate_points(int) to authenticated;
grant execute on function public.mood_stats() to authenticated;
grant execute on function public.claim_ai_use(text) to authenticated;

-- =========================================================
-- 寵物照片
-- bucket 是公開讀取（照片網址存在 pets.photo_url）；
-- 透過 API 只能列出、上傳、修改、刪除自己帳號的資料夾
-- =========================================================
alter table public.pets add column if not exists photo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('pet-photos', 'pet-photos', true, 1048576, array['image/jpeg'])
  on conflict (id) do nothing;

drop policy if exists "read own pet photos" on storage.objects;
create policy "read own pet photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "add own pet photos" on storage.objects;
create policy "add own pet photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "change own pet photos" on storage.objects;
create policy "change own pet photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "delete own pet photos" on storage.objects;
create policy "delete own pet photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =========================================================
-- 心情自評：改成「每週、每個測量日」各一筆。
-- 舊限制是每週一筆，第 30 天會蓋掉同一週的第 0 天。day 空白的每週紀錄仍然一週一筆
-- =========================================================
alter table public.mood_checkins drop constraint if exists mood_checkins_owner_id_week_start_key;
create unique index if not exists mood_checkins_owner_week_day_key
  on public.mood_checkins (owner_id, week_start, day) nulls not distinct;

notify pgrst, 'reload schema';
