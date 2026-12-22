import test from 'node:test';
import assert from 'node:assert/strict';
import { followupsFor } from '../js/logic/followup.js';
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
  for (const text of ['昏迷了', '叫不醒', '站不起來', '大量出血']) assert.equal(detectEmergency(text), 'other', text);
  assert.equal(detectEmergency('吐血'), 'vomiting');
  assert.equal(detectEmergency('一直 嘔吐'), 'vomiting');
  assert.equal(detectEmergency('巧克力被牠吃掉了'), 'ingestion');
});

test('不是緊急狀況', () => {
  for (const text of ['吐了一次精神很好', '一直吐舌頭', '打噴嚏', '今天都不吃', '尿很多', '', undefined]) {
    assert.equal(detectEmergency(text), null, String(text));
  }
});

// 複查列出的說法，加上每一類至少三個新的變化
const MORE = {
  cat_no_urine: ['沒辦法尿尿', '尿不了', '無法排尿', '無法尿尿', '排不出尿', '尿不下來', '尿閉',
    '不能小便', '一直往砂盆跑', '砂盆蹲很久', '沒辦法好好尿'],
  breathing: ['呼吸有困難', '呼吸好像很困難', '呼吸不過來', '呼吸不到', '一直喘', '喘不停',
    '吸不到氣', '張著嘴巴喘', '喘不上氣', '舌頭發白', '牙齦發青'],
  vomiting: ['吐個沒完', '吐了5次', '吐了五次', '吐了又吐', '嘔吐不止', '吐出白沫', '吐了好多血', '瘋狂嘔吐'],
  seizure: ['抽慉', '一直抽', '全身抽個不停', '四肢僵直', '突然癱倒抖個不停'],
  other: ['昏倒', '暈倒', '沒有意識', '失去意識', '突然倒地', '沒有反應'],
  ingestion: ['喝了漂白水', '舔到清潔劑', '吞了一顆電池', '啃了乾燥劑', '喝到農藥', '漂白水被牠喝掉了'],
};

test('換個說法也認得', () => {
  for (const [key, list] of Object.entries(MORE)) {
    for (const phrase of list) assert.equal(detectEmergency(`我家貓${phrase}怎麼辦`), key, phrase);
  }
});

test('吐一兩次、追問的選項和一般症狀不算緊急', () => {
  for (const text of ['吐了一次精神很好', '吐了兩次', '吐了一下，一直叫', '吃了會吐', '喝很多水', '吃很少', '沒有便便', '一直躲起來', '拉肚子']) {
    assert.equal(detectEmergency(text), null, text);
  }
  for (const species of ['cat', 'dog']) {
    for (const category of ['吃飯', '生病', '行為', '其他']) {
      for (const [, label] of followupsFor(category, { species }).flatMap((f) => f.opts)) {
        assert.equal(detectEmergency(label), label === '蹲很久尿不出來' ? 'cat_no_urine' : null, label);
      }
    }
  }
});

test('狗尿不出來的原因不寫貓咪', () => {
  assert.doesNotMatch(emergencyResult('cat_no_urine', 'dog').reasons[0], /貓/);
  assert.match(emergencyResult('cat_no_urine', 'cat').reasons[0], /貓咪/);
});
