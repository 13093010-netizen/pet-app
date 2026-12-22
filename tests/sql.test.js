import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const TABLES = [
  'commitments', 'emergency_contacts', 'daily_tasks_done', 'push_subscriptions',
  'ai_usage', 'consents', 'points_ledger', 'donation_progress',
];

const read = () => readFileSync(new URL('../supabase/004_competition_v2.sql', import.meta.url), 'utf8')
  .replace(/--.*$/gm, '');

for (const t of TABLES) {
  test(`004: ${t} 有建表並啟用 RLS`, () => {
    const sql = read();
    assert.match(sql, new RegExp(`create\\s+table\\s+(if\\s+not\\s+exists\\s+)?(public\\.)?${t}\\b`, 'i'));
    assert.match(sql, new RegExp(`alter\\s+table\\s+(public\\.)?${t}\\s+enable\\s+row\\s+level\\s+security`, 'i'));
  });
}

test('004: mood_stats 至少 5 位不同填答者才回傳該測量日，並附人數', () => {
  const sql = read();
  assert.match(sql, /having\s+count\(distinct\s+m\.owner_id\)\s*>=\s*5/i);
  assert.match(sql, /returns\s+table\s*\(\s*day\s+smallint,\s*avg_mood\s+numeric,\s*n\s+bigint\s*\)/i);
});

for (const t of ['points_ledger', 'daily_tasks_done']) {
  test(`004: ${t} 只開放讀取，用戶端不能直接寫入`, () => {
    const policies = [...read().matchAll(new RegExp(`create\\s+policy\\s+"[^"]*"\\s+on\\s+(?:public\\.)?${t}\\s+for\\s+(\\w+)`, 'gi'))];
    assert.deepEqual(policies.map((m) => m[1].toLowerCase()), ['select']);
  });
}

for (const fn of ['award_task_points', 'donate_points', 'redeem_cosmetic']) {
  test(`004: ${fn} 存在且為 security definer`, () => {
    const header = read().match(new RegExp(`create\\s+or\\s+replace\\s+function\\s+public\\.${fn}\\s*\\(([\\s\\S]*?)\\$\\$`, 'i'));
    assert.ok(header, `找不到 ${fn}`);
    assert.match(header[1], /security\s+definer/i);
  });
}

test('004: claim_ai_use 用鎖做原子的每日 20 次上限', () => {
  const fn = read().match(/create\s+or\s+replace\s+function\s+public\.claim_ai_use\s*\(([\s\S]*?)\$\$([\s\S]*?)\$\$/i);
  assert.ok(fn, '找不到 claim_ai_use');
  const [, header, body] = fn;
  assert.match(header, /returns\s+boolean/i);
  assert.match(header, /security\s+definer/i);
  assert.match(body, /pg_advisory_xact_lock\(hashtext\(uid::text\)\)/i);
  assert.match(body, />=\s*20\b/);
});

test('004: ai_usage 用戶端不能直接寫入', () => {
  const sql = read();
  const policies = [...sql.matchAll(/create\s+policy\s+"[^"]*"\s+on\s+(?:public\.)?ai_usage\s+for\s+(\w+)/gi)];
  assert.deepEqual(policies.map((m) => m[1].toLowerCase()), ['select']);
  assert.match(sql, /revoke\s+insert,\s*update,\s*delete\s+on\s+public\.ai_usage\s+from\s+anon,\s*authenticated/i);
});

test('004: pets 有 photo_url 欄位', () => {
  assert.match(read(), /alter\s+table\s+public\.pets\s+add\s+column\s+if\s+not\s+exists\s+photo_url\s+text/i);
});

test('004: pet-photos bucket 可重複執行', () => {
  assert.match(read(), /insert\s+into\s+storage\.buckets[\s\S]*?'pet-photos'[\s\S]*?on\s+conflict\s*\(id\)\s*do\s+nothing/i);
});

test('004: pet-photos 只能讀寫自己的資料夾', () => {
  const policies = [...read().matchAll(/create\s+policy\s+"[^"]*"\s+on\s+storage\.objects\s+for\s+(\w+)\s+to\s+(\w+)([^;]*);/gi)];
  assert.deepEqual(policies.map((m) => m[1].toLowerCase()).sort(), ['delete', 'insert', 'select', 'update']);
  for (const [, op, role, body] of policies) {
    assert.equal(role, 'authenticated', op);
    assert.match(body, /bucket_id\s*=\s*'pet-photos'/, op);
    assert.match(body, /\(storage\.foldername\(name\)\)\[1\]\s*=\s*\(select\s+auth\.uid\(\)\)::text/, op);
  }
});

test('004: 心情自評改成每週每個測量日一筆（可重複執行）', () => {
  const sql = read();
  assert.match(sql, /alter\s+table\s+public\.mood_checkins\s+drop\s+constraint\s+if\s+exists\s+mood_checkins_owner_id_week_start_key\s*;/i);
  assert.match(sql, /create\s+unique\s+index\s+if\s+not\s+exists\s+mood_checkins_owner_week_day_key\s+on\s+public\.mood_checkins\s*\(\s*owner_id,\s*week_start,\s*day\s*\)\s*nulls\s+not\s+distinct\s*;/i);
  assert.ok(sql.indexOf('mood_checkins_owner_week_day_key') < sql.indexOf('notify pgrst'));
});
