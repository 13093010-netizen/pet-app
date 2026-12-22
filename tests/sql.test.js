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
