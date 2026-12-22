import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dueToday, taipeiNow, pushDate } from '../supabase/functions/_shared/due.js';
import { dueToday as appDueToday } from '../js/rules.js';

const r = { enabled: true, alarm: true, freq: 'daily', next_date: '2026-12-01', remind_time: '08:00:00', last_done: null };

test('伺服器用台灣時間', () => {
  assert.deepEqual(taipeiNow(new Date('2026-12-22T16:05:00Z')), { today: '2026-12-23', minutes: 5 });
});

test('時間到的 10 分鐘內才推播', () => {
  const at = (minutes) => pushDate(r, { today: '2026-12-23', minutes });
  assert.equal(at(479), null);
  assert.equal(at(480), '2026-12-23');
  assert.equal(at(489), '2026-12-23');
  assert.equal(at(490), null);
});

test('關閉、不要通知、沒有時間、今天做完：都不推播', () => {
  const now = { today: '2026-12-23', minutes: 480 };
  for (const over of [{ enabled: false }, { alarm: false }, { remind_time: null }, { last_done: '2026-12-23' }, { next_date: '2026-12-24' }]) {
    assert.equal(pushDate({ ...r, ...over }, now), null, JSON.stringify(over));
  }
});

test('跨過午夜的提醒算前一天', () => {
  assert.equal(pushDate({ ...r, remind_time: '23:58' }, { today: '2026-12-24', minutes: 0 }), '2026-12-23');
});

test('到期判斷和 App 主頁一致', () => {
  for (const freq of ['daily', 'weekdays', 'weekly', 'once']) {
    for (const next_date of ['2026-12-01', '2026-12-30']) {
      for (const last_done of [null, '2026-12-01', '2026-12-26']) {
        for (const today of ['2026-12-25', '2026-12-26']) {
          const row = { ...r, freq, next_date, last_done };
          assert.equal(dueToday(row, today), appDueToday(row, today), JSON.stringify([row, today]));
        }
      }
    }
  }
});

test('排程 SQL 可重複執行，沒有寫死密鑰', () => {
  const sql = readFileSync(new URL('../supabase/005_push_cron.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
  assert.match(sql, /create table if not exists public\.push_log/i);
  assert.match(sql, /alter table public\.push_log\s+enable row level security/i);
  assert.match(sql, /cron\.unschedule[\s\S]*cron\.schedule/i);
  assert.match(sql, /\*\/5 \* \* \* \*/);
  assert.match(sql, /vault\.decrypted_secrets/);
});
