import test from 'node:test';
import assert from 'node:assert/strict';
import { askGroups } from '../js/content.js';
import { mergeLevel } from '../js/logic/levels.js';
import { followupsFor, matchSymptoms, textToSymptoms, ruleCheck } from '../js/logic/followup.js';

const today = '2026-12-22';
const cat = { species: 'cat', adopted_on: '2026-12-10', birthday: '2024-01-01' };
const dog = { ...cat, species: 'dog' };
const check = (over) => ruleCheck({ category: '其他', answers: {}, description: '', pet: cat, logs: [], today, ...over });

test('每個分類追問 2–3 題，不問物種和到家天數', () => {
  for (const category of ['吃飯', '生病', '行為', '其他']) {
    for (const pet of [cat, dog, null]) {
      const list = followupsFor(category, pet);
      assert.ok(list.length >= 2 && list.length <= 3, category);
      for (const f of list) {
        assert.ok(f.key && f.q && f.opts.length >= 2);
        assert.ok(!['species', 'adopted'].includes(f.key));
        assert.doesNotMatch(f.q, /貓還是狗|到家/);
      }
    }
  }
});

test('行為選項依物種調整', () => {
  const values = (pet) => followupsFor('行為', pet)[0].opts.map(([v]) => v);
  assert.ok(values(cat).includes('母雞蹲而且不太動') && !values(cat).includes('夾尾巴'));
  assert.ok(values(dog).includes('夾尾巴') && !values(dog).includes('母雞蹲而且不太動'));
});

test('從描述抓症狀', () => {
  assert.deepEqual(matchSymptoms('今天都不吃，還吐了', 'cat'), ['不吃', '吐了']);
  assert.deepEqual(matchSymptoms('一直抓沙發', 'cat'), []);
});

test('規則查不到：沒有燈號，交給下限黃燈', () => {
  assert.equal(check({ description: '眼睛怪怪的' }).ruleLevel, null);
  // 選「其他狀況」又沒精神，也不能變成綠燈
  assert.equal(check({ category: '生病', answers: { sign: 'other', duration: 'today', energy: '沒精神' } }).ruleLevel, null);
});

test('選到的症狀照固定規則給燈號', () => {
  const eat = (eating, duration) => check({ category: '吃飯', answers: { eating, duration, energy: '很好' } }).ruleLevel;
  assert.equal(eat('吃很少', 'today'), 'green');
  assert.equal(eat('不吃', '1-2d'), 'yellow');
  assert.equal(eat('不吃', '2d+'), 'red');
});

test('描述裡的緊急字眼是紅燈，出血至少黃燈', () => {
  for (const description of ['剛剛一直抽搐', '呼吸困難', '誤食巧克力', '尿不出來', '叫不醒']) {
    assert.equal(check({ description }).ruleLevel, 'red', description);
  }
  assert.equal(check({ description: '打噴嚏有血' }).ruleLevel, 'yellow');
});

test('紀錄顯示的變化只會把燈號往上拉', () => {
  const logs = ['2026-12-21', '2026-12-22'].map((log_date) => ({ log_date, urine_count: 0 }));
  const answers = { eating: '吃很少', duration: 'today', energy: '很好' };
  const r = check({ category: '吃飯', answers, logs });
  assert.equal(r.ruleLevel, 'red');
  assert.ok(r.reasons.some((s) => s.includes('尿塊')));
  assert.equal(check({ description: '怪怪的', logs }).ruleLevel, 'red');
});

test('描述有認不得的部分', () => {
  for (const species of ['cat', 'dog']) {
    for (const item of askGroups(species).flatMap((g) => g.items)) {
      assert.equal(textToSymptoms(item, species).unmatched, false, item);
    }
  }
  assert.deepEqual(textToSymptoms('我家貓今天有點打噴嚏，怎麼辦？'), { symptoms: ['打噴嚏'], unmatched: false });
  assert.deepEqual(textToSymptoms('打噴嚏，眼睛腫'), { symptoms: ['打噴嚏'], unmatched: true });
  assert.equal(textToSymptoms('沒有打噴嚏').unmatched, true);
});

test('輕微症狀旁邊有認不得的內容：黃燈', () => {
  const mixed = ['打噴嚏，眼睛腫', '打噴嚏，嘴唇有點白', '吐了，站不穩一直倒', '有點軟便，一直流口水', '一直叫，肚子很脹',
    '一直叫，可是尿很少', '一直躲起來，後腳拖著走'];
  for (const description of mixed) {
    const r = check({ description });
    assert.equal(mergeLevel(r.ruleLevel, null), 'yellow', description);
  }
  const answered = check({ category: '生病', answers: { sign: '打噴嚏', duration: 'today', energy: '很好' }, description: '眼睛腫' });
  assert.equal(answered.ruleLevel, null);
  assert.equal(check({ description: '打噴嚏' }).ruleLevel, 'green');
  // 認不得的內容不會把原本的紅燈拉低
  assert.equal(check({ category: '吃飯', answers: { eating: '不吃', duration: '2d+' }, description: '眼睛腫' }).ruleLevel, 'red');
  assert.equal(check({ description: '貓咪不尿尿' }).ruleLevel, 'red');
});
