import test from 'node:test';
import assert from 'node:assert/strict';
import { triage } from '../js/rules.js';
import { askGroups } from '../js/content.js';

const today = '2026-12-22';
const pet = (species) => ({ species, adopted_on: '2026-12-10', birthday: '2024-01-01', name: '小米' });
const level = (symptom, duration, species) => triage([symptom], duration, pet(species), [], today).level;

test('貓的母雞蹲而且不太動、叫聲異常：任何持續時間都至少建議就醫', () => {
  for (const symptom of ['母雞蹲而且不太動', '叫聲異常']) {
    for (const duration of ['today', '1-2d', '2d+']) {
      assert.ok(level(symptom, duration, 'cat') >= 1, `${symptom} ${duration}`);
    }
  }
});

test('貓一直躲起來：超過今天才升級', () => {
  assert.equal(level('一直躲起來', 'today', 'cat'), 0);
  assert.ok(level('一直躲起來', '1-2d', 'cat') >= 1);
  assert.ok(level('一直躲起來', '2d+', 'cat') >= 1);
});

test('狗的同樣症狀不會因此升級', () => {
  for (const symptom of ['母雞蹲而且不太動', '叫聲異常', '一直躲起來']) {
    for (const duration of ['today', '1-2d']) {
      assert.equal(level(symptom, duration, 'dog'), 0, `${symptom} ${duration}`);
    }
  }
});

test('貓痛訊號不會蓋掉紅燈的理由', () => {
  const r = triage(['母雞蹲而且不太動', '蹲很久尿不出來'], 'today', pet('cat'), [], today);
  assert.equal(r.level, 2);
  assert.match(r.body, /尿不出來/);
});

test('母雞蹲而且不太動、叫聲異常只出現在貓的症狀選項', () => {
  const items = (species) => askGroups(species).flatMap((g) => g.items);
  for (const symptom of ['母雞蹲而且不太動', '叫聲異常']) {
    assert.ok(items('cat').includes(symptom), symptom);
    assert.ok(!items('dog').includes(symptom), symptom);
  }
});

test('貓母雞蹲而且不太動：今天才開始也至少建議就醫', () => {
  assert.ok(level('母雞蹲而且不太動', 'today', 'cat') >= 1);
});
