import test from 'node:test';
import assert from 'node:assert/strict';
import { surveyDue, canSpend, surveyedDays } from '../js/logic/wellbeing.js';
import { ownerLevel } from '../js/logic/journey.js';

test('問卷：同意後在第 7、14、21、30 天，錯過的補問最近一次', () => {
  assert.equal(surveyDue(7, true, []), 7);
  assert.equal(surveyDue(7, false, []), null);
  assert.equal(surveyDue(8, true, [7]), null);
  assert.equal(surveyDue(8, true, []), 7);
  assert.equal(surveyDue(6, true, []), null);
  assert.equal(surveyDue(22, true, [7]), 21);
  assert.equal(surveyDue(30, true, [7, 14, 21]), 30);
  assert.equal(surveyDue(31, true, [7, 14, 21]), 30);
  assert.equal(surveyDue(90, true, [30]), null);
});

test('只有回答過「想放棄」或「下一步」的才算填完問卷', () => {
  assert.deepEqual(surveyedDays([
    { day: 0, mood: 3 }, { day: null, mood: 2, want_quit: false },
    { day: 7, mood: 3, want_quit: false, knows_next: true },
    { day: 30, mood: 2, want_quit: null, knows_next: null },
  ]), [7]);
});

test('點數夠才能花', () => {
  assert.equal(canSpend(5, 10), false);
  assert.equal(canSpend(10, 10), true);
  assert.equal(canSpend(150, 0), false);
});

test('飼主等級：每累積 100 點升一級', () => {
  assert.deepEqual(ownerLevel(0), { level: 1, toNext: 100, percent: 0 });
  assert.deepEqual(ownerLevel(160), { level: 2, toNext: 40, percent: 60 });
  assert.deepEqual(ownerLevel(200), { level: 3, toNext: 100, percent: 0 });
});
