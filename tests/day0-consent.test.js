// 第 0 天的擔心分數：沒同意前只留在手機裡
import test from 'node:test';
import assert from 'node:assert/strict';
import { carryOver, setMoodConsent, pendingAssessment, pendingWorry } from '../js/logic/assess.js';

function setup(consent) {
  const saved = [];
  const state = { consent };
  const db = {
    saveReadiness: async () => {},
    getConsent: async () => state.consent,
    saveConsent: async (kind, granted) => { state.consent = granted; },
  };
  const saveDay = async (fields, date) => { saved.push({ ...fields, date }); return true; };
  pendingWorry.clear();
  pendingAssessment.save({ arrived: false, answers: {}, worry: 4, done: true });
  return { db, saveDay, saved };
}

test('還沒回答同意：不寫入，分數留在手機；之後同意才記為第 0 天', async () => {
  const { db, saveDay, saved } = setup(null);
  await carryOver(db, '2026-12-23', saveDay);
  await carryOver(db, '2026-12-24', saveDay);
  assert.deepEqual(saved, []);
  assert.equal(pendingAssessment.load(), null);
  assert.equal(pendingWorry.load().score, 4);
  await setMoodConsent(db, true, saveDay);
  assert.deepEqual(saved, [{ day: 0, mood: 4, date: '2026-12-23' }]);
  assert.equal(pendingWorry.load(), null);
  await setMoodConsent(db, true, saveDay);
  assert.equal(saved.length, 1);
});

test('已經同意：直接記第 0 天', async () => {
  const { db, saveDay, saved } = setup(true);
  await carryOver(db, '2026-12-23', saveDay);
  assert.deepEqual(saved, [{ day: 0, mood: 4, date: '2026-12-23' }]);
  assert.equal(pendingWorry.load(), null);
});

test('不同意：分數丟掉，之後改成同意也不會寫', async () => {
  for (const before of [false, null]) {
    const { db, saveDay, saved } = setup(before);
    await carryOver(db, '2026-12-23', saveDay);
    if (before === null) await setMoodConsent(db, false, saveDay);
    assert.equal(pendingWorry.load(), null);
    await setMoodConsent(db, true, saveDay);
    assert.deepEqual(saved, []);
  }
});

test('讀不到同意紀錄：不寫入也不丟掉', async () => {
  const { db, saveDay, saved } = setup(true);
  db.getConsent = async () => { throw { code: 'PGRST205' }; };
  assert.equal(await carryOver(db, '2026-12-23', saveDay), true);
  assert.deepEqual(saved, []);
  assert.equal(pendingWorry.load().score, 4);
});
