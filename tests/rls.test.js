// 私密分數只有本人看得到（靜態檢查 SQL；實際的第二帳號測試要在資料庫上做）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8').replace(/--.*$/gm, '');

const policies = (sql, table) => [...sql.matchAll(new RegExp(`create\\s+policy\\s+"[^"]*"\\s+on\\s+public\\.${table}\\b([^;]*);`, 'gi'))].map((m) => m[1]);

// consents 用 user_id；mood_checkins 是舊表，欄位叫 owner_id（政策在 schema.sql）
for (const [table, file, column] of [['consents', '004_competition_v2.sql', 'user_id'], ['mood_checkins', 'schema.sql', 'owner_id']]) {
  test(`${table} 只有本人能讀寫`, () => {
    const all = [...policies(read('schema.sql'), table), ...policies(read('004_competition_v2.sql'), table)];
    assert.ok(policies(read(file), table).length, `找不到 ${table} 的政策`);
    const own = new RegExp(`${column}\\s*=\\s*\\(\\s*select\\s+auth\\.uid\\(\\)\\s*\\)`, 'i');
    for (const body of all) {
      assert.match(body, /to\s+authenticated/i);
      assert.match(body, own);
    }
    assert.match(read('schema.sql') + read('004_competition_v2.sql'), new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`, 'i'));
  });
}

test('mood_stats 不回傳任何使用者欄位', () => {
  const columns = read('004_competition_v2.sql').match(/function\s+public\.mood_stats\(\)\s*returns\s+table\s*\(([^)]*)\)/i);
  assert.ok(columns);
  assert.doesNotMatch(columns[1], /user_id|owner_id/i);
});
