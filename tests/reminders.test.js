import test from 'node:test';
import assert from 'node:assert/strict';
import { groupReminders, kindChoices, newReminder, buildReminder, completePatch } from '../js/logic/reminders.js';
import { listHtml, formHtml } from '../js/views/reminders.js';
import { homeHtml } from '../js/views/home.js';
import { journeyDay } from '../js/logic/journey.js';

const TODAY = '2026-12-23';
const r = (over) => ({ id: over.kind, title: over.kind, freq: 'daily', next_date: TODAY, remind_time: '08:00:00', enabled: true, alarm: true, last_done: null, ...over });
const OLD = ['feed', 'litter', 'walk', 'deworm', 'vaccine', 'med', 'other'].map((kind) => r({ kind }));

test('四類提醒；舊資料每一筆都分得到組', () => {
  const groups = groupReminders(OLD, 'cat');
  assert.deepEqual(groups.map((g) => g.label), ['餵食', '鏟砂', '疫苗與心絲蟲', '吃藥', '其他']);
  assert.equal(groups.flatMap((g) => g.rows).length, OLD.length);
  assert.deepEqual(groupReminders([r({ kind: undefined })], 'dog').map((g) => g.label), ['餵食', '散步', '疫苗與心絲蟲', '吃藥', '其他']);
  assert.equal(groupReminders([], 'dog').length, 4);
});

test('新增只給四類的選項；編輯舊提醒保留原本的種類', () => {
  assert.deepEqual(kindChoices('cat').map((c) => c[0]), ['feed', 'litter', 'vaccine', 'deworm', 'med']);
  assert.deepEqual(kindChoices('dog').map((c) => c[0]), ['feed', 'walk', 'vaccine', 'deworm', 'med']);
  assert.ok(kindChoices('cat', 'walk').some((c) => c[0] === 'walk'));
  assert.ok(kindChoices('cat', 'other').some((c) => c[0] === 'other'));
});

test('新提醒的預設值', () => {
  assert.equal(newReminder('litter', TODAY).title, '清貓砂');
  assert.equal(newReminder('deworm', TODAY).freq, 'monthly');
  assert.equal(newReminder('vaccine', TODAY).freq, 'yearly');
  assert.equal(newReminder('feed', TODAY).next_date, TODAY);
});

const values = { kind: 'feed', title: ' 早餐 ', freq: 'daily', next_date: TODAY, remind_time: '08:00', amount_g: '40', look: '', alarm: true };

test('表單轉成資料列：只用資料表有的欄位', () => {
  const { row } = buildReminder(values);
  assert.deepEqual(row, { kind: 'feed', title: '早餐', freq: 'daily', next_date: TODAY, remind_time: '08:00', amount_g: 40, look: null, alarm: true });
  assert.equal(buildReminder({ ...values, kind: 'med' }).row.amount_g, null);
  assert.equal(buildReminder({ ...values, remind_time: '', amount_g: '' }).row.remind_time, null);
});

test('表單檢查', () => {
  for (const bad of [{ title: ' ' }, { title: 'a'.repeat(41) }, { next_date: '' }, { amount_g: '-1' }, { amount_g: '5001' }, { amount_g: '1.5' }, { freq: 'hourly' }, { look: 'a'.repeat(41) }]) {
    assert.ok(buildReminder({ ...values, ...bad }).error, JSON.stringify(bad));
  }
});

test('一次性提醒改日期後會再次生效', () => {
  const before = r({ kind: 'vaccine', freq: 'once', next_date: '2026-12-01', last_done: '2026-12-01' });
  assert.equal(buildReminder({ ...values, kind: 'vaccine', freq: 'once', next_date: '2027-01-05' }, before).row.last_done, null);
  assert.ok(!('last_done' in buildReminder({ ...values, kind: 'vaccine', freq: 'once', next_date: '2026-12-01' }, before).row));
});

test('完成：記下今天並排下一次', () => {
  assert.deepEqual(completePatch(r({ kind: 'deworm', id: 'x', freq: 'monthly', next_date: '2026-12-01' }), TODAY), { id: 'x', last_done: TODAY, next_date: '2027-01-23' });
  assert.equal(completePatch(r({ kind: 'vaccine', freq: 'once' }), TODAY).next_date, TODAY);
});

test('提醒頁：舊提醒都看得到，可編輯、開關、刪除', () => {
  const pet = { id: 'p', name: '<橘>', species: 'cat' };
  const rows = Array.from({ length: 11 }, (_, i) => r({ kind: ['feed', 'other'][i % 2], id: `id${i}`, title: `舊提醒${i}` }));
  const html = listHtml({ pets: [pet], pet, reminders: rows, today: TODAY });
  for (let i = 0; i < 11; i += 1) {
    for (const t of [`舊提醒${i}<`, `#/reminders/edit/id${i}"`, `data-toggle="id${i}"`, `data-delete="id${i}"`, `data-done="id${i}"`]) assert.ok(html.includes(t), t);
  }
  assert.match(html, /提醒設定/);
  assert.ok(!html.includes('<橘>'));
  assert.match(listHtml({ pets: [pet], pet, reminders: null, today: TODAY }), /暫時讀不到/);
});

test('提醒表單帶入原本的值', () => {
  const html = formHtml({ pet: { species: 'cat' }, reminder: r({ kind: 'feed', id: 'z', title: '<餐>', amount_g: 35 }) });
  for (const t of ['value="&lt;餐&gt;"', 'value="08:00"', `value="${TODAY}"`, 'value="35"', 'data-kind="feed" aria-pressed="true"']) assert.ok(html.includes(t), t);
});

test('主頁一直有「管理提醒」', () => {
  const pet = { id: 'p', name: '橘', species: 'cat' };
  const journey = journeyDay(TODAY, TODAY);
  assert.match(homeHtml({ pet, journey, points: 0 }), /href="#\/reminders"[^>]*>管理提醒</);
  assert.match(homeHtml({ pet, journey, points: 0, reminders: [r({ kind: 'feed' })] }), /今天的提醒[\s\S]*管理提醒/);
});
