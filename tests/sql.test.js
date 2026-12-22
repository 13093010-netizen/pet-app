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
