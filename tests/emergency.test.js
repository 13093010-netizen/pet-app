import test from 'node:test';
import assert from 'node:assert/strict';
import { EMERGENCY, emergencyResult } from '../js/logic/emergency.js';

test('緊急清單的項目固定', () => {
  assert.deepEqual(EMERGENCY, [
    { key: 'seizure', label: '抽搐' },
    { key: 'breathing', label: '呼吸困難' },
    { key: 'ingestion', label: '誤食' },
    { key: 'cat_no_urine', label: '貓咪不尿尿' },
    { key: 'vomiting', label: '持續嘔吐' },
  ]);
});

test('每個緊急項目都回傳紅燈結果卡', () => {
  for (const { key } of EMERGENCY) {
    const card = emergencyResult(key);
    assert.equal(card.level, 'red', key);
    assert.equal(card.source, 'emergency', key);
    assert.equal(card.aiNote, null, key);
    assert.ok(card.title, key);
    assert.ok(card.reasons.length > 0, key);
    assert.match(card.todo[0], /24 小時/, key);
    assert.deepEqual(card.seeVetIf, [], key);
  }
});

test('不認得的項目仍然回傳紅燈，不會壞掉', () => {
  const card = emergencyResult('unknown');
  assert.equal(card.level, 'red');
  assert.match(card.todo[0], /24 小時/);
});
