// 30 天陪伴期：天數、每日任務、完成任務、照片、目前的寵物、畢業回顧
import test from 'node:test';
import assert from 'node:assert/strict';
import { journeyDay, tasksFor, POINTS_PER_TASK, weekLabel, dialDays, completeTask, localDone, worryChange, pointsSum } from '../js/logic/journey.js';
import { changePetPhoto } from '../js/logic/photo.js';
import { S, setPets } from '../js/state.js';
import { addDays } from '../js/util.js';
import { containsBanned } from '../js/logic/safety.js';

const TODAY = '2026-12-23';

test('journeyDay：到家當天是第 1 天，第 31 天起畢業', () => {
  assert.deepEqual(journeyDay(addDays(TODAY, -5), TODAY), { day: 6, graduated: false, label: 'DAY 6/30' });
  assert.equal(journeyDay(TODAY, TODAY).day, 1);
  assert.equal(journeyDay(addDays(TODAY, 3), TODAY).day, 1);
  assert.equal(journeyDay(null, TODAY).day, 1);
  assert.equal(journeyDay(undefined, TODAY).day, 1);
  assert.equal(journeyDay(addDays(TODAY, -29), TODAY).graduated, false);
  assert.deepEqual(journeyDay(addDays(TODAY, -30), TODAY), { day: 31, graduated: true, label: '日常模式' });
});

test('tasksFor：貓狗第 1 到 30 天都有 1 到 3 個任務', () => {
  assert.equal(POINTS_PER_TASK, 10);
  assert.ok(tasksFor('cat', 1).length);
  for (const species of ['cat', 'dog']) {
    for (let day = 1; day <= 30; day++) {
      const tasks = tasksFor(species, day);
      assert.ok(tasks.length >= 1 && tasks.length <= 3, `${species} ${day}`);
      for (const t of tasks) assert.ok(t && !containsBanned(t), t);
    }
    assert.deepEqual(tasksFor(species, 31), []);
  }
  assert.deepEqual(tasksFor('cat', 6), ['量體重並記錄', '陪玩逗貓棒 10 分鐘', '查好附近的動物醫院']);
});

test('週次標籤和轉盤上的天數', () => {
  assert.equal(weekLabel(1), '第 1 週・適應新家');
  assert.equal(weekLabel(8), '第 2 週・建立習慣');
  assert.equal(weekLabel(30), '第 5 週・準備畢業');
  assert.deepEqual(dialDays(6), [3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(dialDays(1), [null, null, null, 1, 2, 3, 4]);
  assert.deepEqual(dialDays(30), [27, 28, 29, 30, null, null, null]);
});

const memory = () => {
  const data = {};
  return (k, v) => { if (v === undefined) return data[k] ?? null; data[k] = v; return null; };
};

test('completeTask：加點一次，重複勾不再加', async () => {
  const calls = [];
  let first = true;
  const db = { markTaskDone: async (...a) => { calls.push(a); const n = first ? 10 : 0; first = false; return n; } };
  const store = memory();
  assert.deepEqual(await completeTask(db, store, 'p1', 6, 0), { added: 10, pending: false });
  assert.deepEqual(await completeTask(db, store, 'p1', 6, 0), { added: 0, pending: false });
  assert.deepEqual(calls[0], ['p1', 6, 0]);
  assert.deepEqual(localDone(store, 'p1', 6), [0]);
});

test('completeTask：資料庫還沒有函式時只記在手機', async () => {
  for (const code of ['PGRST202', '42883']) {
    const store = memory();
    const db = { markTaskDone: async () => { throw Object.assign(new Error('missing'), { code }); } };
    assert.deepEqual(await completeTask(db, store, 'p1', 2, 1), { added: 0, pending: true });
    assert.deepEqual(localDone(store, 'p1', 2), [1]);
    assert.deepEqual(localDone(store, 'p1', 3), []);
    assert.deepEqual(localDone(store, 'p2', 2), []);
  }
});

test('completeTask：其他錯誤往外丟，不標記完成；壞掉的暫存不會當掉', async () => {
  const store = memory();
  const db = { markTaskDone: async () => { throw new Error('Failed to fetch'); } };
  await assert.rejects(completeTask(db, store, 'p1', 2, 1));
  assert.deepEqual(localDone(store, 'p1', 2), []);
  store('tasksDone:p1:2', '{oops');
  assert.deepEqual(localDone(store, 'p1', 2), []);
});

test('擔心程度變化只看有天數的量表', () => {
  const rows = [
    { day: 0, mood: 4, week_start: '2026-11-02' },
    { mood: 1, week_start: '2026-12-21' }, // 舊版的心情紀錄，方向相反，不能拿來比
    { day: 14, mood: 3, week_start: '2026-11-16' },
    { day: 30, mood: 2, week_start: '2026-11-30' },
  ];
  assert.deepEqual(worryChange(rows), { first: 4, latest: 2, hasFinal: true });
  assert.deepEqual(worryChange([{ mood: 3 }]), { first: null, latest: null, hasFinal: false });
});

test('點數餘額是帳本 delta 的總和', () => {
  assert.equal(pointsSum([{ delta: 10 }, { delta: 10 }, { delta: -5 }]), 15);
  assert.equal(pointsSum([]), 0);
});

test('changePetPhoto：上傳後把網址存到 pets.photo_url，網址帶版本避免舊快取', async () => {
  const log = [];
  const db = {
    uploadPetPhoto: async (id, blob) => { log.push(['upload', id, blob]); return `https://x/${id}.jpg`; },
    savePet: async (row) => { log.push(['save', row]); return { ...row, name: '小橘' }; },
  };
  const pet = await changePetPhoto(db, { id: 'p1', species: 'cat' }, 'file', { shrink: async () => 'blob', now: () => 5 });
  assert.deepEqual(log, [['upload', 'p1', 'blob'], ['save', { id: 'p1', photo_url: 'https://x/p1.jpg?v=5' }]]);
  assert.deepEqual(pet, { id: 'p1', species: 'cat', name: '小橘', photo_url: 'https://x/p1.jpg?v=5' });
});

test('目前的寵物：上次選的，沒有就最新建立的', () => {
  setPets([{ id: 'old' }, { id: 'new' }]);
  assert.equal(S.pet.id, 'new');
  setPets([{ id: 'old' }, { id: 'new' }], 'old');
  assert.equal(S.pet.id, 'old');
  setPets([]);
  assert.equal(S.pet, null);
});
