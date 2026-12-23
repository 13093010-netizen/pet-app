import test from 'node:test';
import assert from 'node:assert/strict';
import { askGroups } from '../js/content.js';
import { containsBanned } from '../js/logic/safety.js';
import { followupsFor } from '../js/logic/followup.js';
import { EMERGENCY, emergencyResult, detectEmergency } from '../js/logic/emergency.js';

test('緊急清單的項目固定', () => {
  assert.deepEqual(EMERGENCY, [
    { key: 'seizure', label: '抽搐' },
    { key: 'breathing', label: '呼吸困難' },
    { key: 'ingestion', label: '誤食' },
    { key: 'cat_no_urine', label: '貓咪不尿尿' },
    { key: 'vomiting', label: '持續嘔吐' },
    { key: 'critical', label: '其他危急狀況' },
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
  for (const text of ['昏迷了', '叫不醒', '站不起來', '大量出血']) assert.equal(detectEmergency(text), 'critical', text);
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
  critical: ['昏倒', '暈倒', '沒有意識', '失去意識', '突然倒地', '沒有反應'],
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

// 第二次複查漏掉的說法，全部列進來
const REREVIEW = {
  seizure: ['全身一直發抖停不下來', '四肢一直划水', '突然倒下腳一直踢', '身體抖個不停還流口水', '牠在抽', '抽了好幾分鐘',
    '全身抖動眼睛翻白', '羊癲瘋發作', '身體一抽一抽的', '突然全身繃緊倒在地上', '羊癲瘋', '癲癇發作'],
  breathing: ['呼吸很用力', '呼吸聲很大像快窒息', '好像噎到了喘不了氣', '肚子起伏很大一直大口吸氣', '沒在呼吸了', '嘴巴開開的在喘',
    '呼吸很快', '上氣不接下氣', '呼吸變得好淺好快', '開口呼吸', '窒息了', '噎住了', '沒有呼吸', '呼吸急促', '卡住喉嚨', '喉嚨卡住了'],
  ingestion: ['誤喝洗碗精', '吃了一顆普拿疼', '把襪子吞進去了', '偷喝咖啡', '吃到有毒的植物', '把橡皮筋吃下去了', '嚼了香菸',
    '喝到清潔劑', '誤喝漂白水', '喝到消毒水'],
  cat_no_urine: ['兩天沒上廁所小號', '尿尿只滴幾滴', '一直去廁所卻什麼都沒有', '小便困難', '排尿困難', '尿道塞住了', '尿尿有困難'],
  vomiting: ['從早上吐到現在', '一天吐了十幾次', '一直乾嘔', '吃什麼吐什麼', '連續吐了三天', '吐了三四次', '喝水也吐', '上吐下瀉',
    '一直作嘔', '今天已經吐第五次了', '吐了十幾次', '吐了第五次', '吐了三次', '吐了十次', '吐了幾次', '吐了大概四五次', '吐了兩三次',
    '吐了二十次', '今天第三次吐了', '吐了很多次'],
  critical: ['昏過去了', '癱軟不動', '叫牠都沒回應', '流了好多血', '血流不止', '被車撞了', '從樓上摔下來', '中暑了', '沒有心跳', '休克了',
    '大量出血', '從高處摔落', '燙傷', '熱衰竭', '失去意識', '叫不醒', '昏倒', '昏迷'],
};

test('第二次複查的說法', () => {
  const missed = [];
  for (const [key, list] of Object.entries(REREVIEW)) {
    for (const phrase of list) {
      const got = detectEmergency(`我家貓${phrase}怎麼辦`);
      if (got !== key) missed.push(`${phrase}: ${got}`);
    }
  }
  assert.deepEqual(missed, []);
});

test('一兩次和一般症狀仍然不算緊急', () => {
  for (const text of ['吐了一次', '吐了兩次', '吐了一兩次', '吐了2次', '第一次吐了', '打噴嚏，眼睛腫', '一直叫，可是尿很少', '有點軟便，一直流口水']) {
    assert.equal(detectEmergency(text), null, text);
  }
  for (const species of ['cat', 'dog']) {
    for (const item of askGroups(species).flatMap((g) => g.items)) {
      if (item !== '蹲很久尿不出來') assert.equal(detectEmergency(item), null, item);
    }
  }
});

test('其他危急狀況的結果卡', () => {
  const card = emergencyResult('critical');
  assert.equal(card.level, 'red');
  assert.match(card.todo[0], /24 小時/);
  assert.ok(card.todo.length >= 4);
  assert.equal(containsBanned([...card.reasons, ...card.todo].join('')), false);
});

test('狗尿不出來的原因不寫貓咪', () => {
  assert.doesNotMatch(emergencyResult('cat_no_urine', 'dog').reasons[0], /貓/);
  assert.match(emergencyResult('cat_no_urine', 'cat').reasons[0], /貓咪/);
});

// QA 2026-12-23：照醫生開的藥在吃，不是誤食
test('正在吃醫生開的藥不算誤食，吃到別人的藥還是算', () => {
  for (const text of ['牠在吃藥中', '最近有在吃藥，精神還可以', '每天按時餵藥', '醫生開的藥吃完了', '吃藥中食慾比較差']) {
    assert.notEqual(detectEmergency(text), 'ingestion', text);
  }
  for (const text of ['吃了我的藥', '不小心吃到藥', '吃了一顆止痛藥', '偷吃了老鼠藥', '在吃藥中又偷吃了巧克力', '吃了我醫生開的藥']) {
    assert.equal(detectEmergency(text), 'ingestion', text);
  }
});
