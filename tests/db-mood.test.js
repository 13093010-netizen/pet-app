// 有天數的心情／擔心程度：每個測量日各自一筆，不能蓋掉第 0 天
import test from 'node:test';
import assert from 'node:assert/strict';
import { saveMoodDay } from '../js/db-mood.js';

// 假的 Supabase：照 onConflict 的欄位決定要更新哪一筆；error 代表資料庫還沒更新
function fakeClient(rows, error = null) {
  return {
    from: (table) => ({
      upsert: async (row, { onConflict }) => {
        assert.equal(table, 'mood_checkins');
        if (error) return { error };
        const keys = onConflict.split(',').filter((k) => k !== 'owner_id');
        const hit = rows.find((r) => keys.every((k) => r[k] === row[k]));
        if (hit) Object.assign(hit, row);
        else rows.push({ ...row });
        return { error: null };
      },
    }),
  };
}

const baseline = () => ({ week_start: '2026-12-21', day: 0, mood: 4, concern: 'night' });
const TODAY = '2026-12-23';

test('第 30 天和第 0 天在同一週，也不會動到第 0 天那筆', async () => {
  const rows = [baseline()];
  assert.equal(await saveMoodDay({ day: 30, mood: 2 }, { sb: fakeClient(rows), today: TODAY }), true);
  assert.deepEqual(rows, [baseline(), { week_start: '2026-12-21', day: 30, mood: 2 }]);
});

test('同一天重填只改那一筆；沒給的欄位保留原值', async () => {
  const rows = [baseline()];
  const sb = fakeClient(rows);
  await saveMoodDay({ day: 0, mood: 3 }, { sb, today: TODAY });
  assert.deepEqual(rows, [{ ...baseline(), mood: 3 }]);
  await saveMoodDay({ day: 30, mood: 1, concern: null, want_quit: false, knows_next: true }, { sb, today: TODAY });
  assert.deepEqual(rows[1], { week_start: '2026-12-21', day: 30, mood: 1, concern: null, want_quit: false, knows_next: true });
});

test('資料庫還沒更新：什麼都不寫、提示、回傳 false', async () => {
  for (const code of ['42P10', '23505', '42703', 'PGRST204']) {
    const rows = [baseline()];
    const toasts = [];
    const ok = await saveMoodDay({ day: 30, mood: 2 }, { sb: fakeClient(rows, { code }), today: TODAY, notify: (m) => toasts.push(m) });
    assert.equal(ok, false, code);
    assert.deepEqual(rows, [baseline()]);
    assert.deepEqual(toasts, ['問卷功能準備中']);
  }
});

test('其他錯誤照常往外丟', async () => {
  await assert.rejects(saveMoodDay({ day: 30, mood: 2 }, { sb: fakeClient([], { code: '42501' }), today: TODAY }));
});
