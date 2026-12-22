import test from 'node:test';
import assert from 'node:assert/strict';
import { EMERGENCY, emergencyResult, detectEmergency } from '../js/logic/emergency.js';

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

const PHRASES = {
  seizure: ['抽搐', '抽筋', '痙攣', '抽蓄', '發抖倒地', '倒在地上一直抖', '全身僵硬', '口吐白沫', '癲癇'],
  breathing: ['呼吸困難', '呼吸很困難', '喘不過氣', '張口呼吸', '呼吸很喘', '舌頭發紫', '牙齦發紫', '張嘴呼吸', '呼吸急促', '喘得很厲害'],
  ingestion: ['誤食', '吃到巧克力', '吞了異物', '咬了電線', '舔了百合', '吃了老鼠藥', '吃到葡萄', '吞了繩子', '吞了一段線',
    '吃了骨頭', '舔了殺蟲劑', '吃到洋蔥', '舔了木糖醇', '咬了藥'],
  cat_no_urine: ['不尿尿', '尿不出來', '尿不太出來', '沒有尿', '沒尿', '蹲砂盆沒尿', '一直跑砂盆', '小便不出來', '沒有小便'],
  vomiting: ['一直吐', '持續嘔吐', '一直嘔吐', '吐不停', '吐很多次', '吐了好幾次', '一直在吐', '不停嘔吐'],
};

test('每種說法放在句子裡都認得出是哪一種緊急狀況', () => {
  for (const [key, list] of Object.entries(PHRASES)) {
    for (const phrase of list) {
      assert.equal(detectEmergency(`我家貓${phrase}怎麼辦`), key, phrase);
    }
  }
});

test('緊急按鈕上的字打出來也算', () => {
  for (const { key, label } of EMERGENCY) assert.equal(detectEmergency(label), key, label);
});

test('其他危急字眼、空格和標點', () => {
  for (const text of ['昏迷了', '叫不醒', '站不起來', '大量出血', '吐血']) assert.equal(detectEmergency(text), 'other', text);
  assert.equal(detectEmergency('一直 嘔吐'), 'vomiting');
  assert.equal(detectEmergency('巧克力被牠吃掉了'), 'ingestion');
});

test('不是緊急狀況', () => {
  for (const text of ['吐了一次精神很好', '一直吐舌頭', '打噴嚏', '今天都不吃', '尿很多', '', undefined]) {
    assert.equal(detectEmergency(text), null, String(text));
  }
});

test('狗尿不出來的原因不寫貓咪', () => {
  assert.doesNotMatch(emergencyResult('cat_no_urine', 'dog').reasons[0], /貓/);
  assert.match(emergencyResult('cat_no_urine', 'cat').reasons[0], /貓咪/);
});
