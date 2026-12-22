import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePet, birthdayFromAge } from '../js/logic/pet.js';
import { ageText } from '../js/util.js';

const ok = { name: '小橘', species: 'cat', adopted_on: '2026-12-23', commitments: [true], age: '', weight: '', contact_name: '', contact_phone: '' };
const bad = (patch, pattern) => assert.match(validatePet({ ...ok, ...patch }) ?? '（通過了）', pattern, JSON.stringify(patch));

test('填好就回傳 null；年齡、體重、緊急照顧人可以空白', () => {
  assert.equal(validatePet(ok), null);
  assert.equal(validatePet({ ...ok, age: '2', weight: '4.3', contact_name: '阿美', contact_phone: '0912345678' }), null);
});

test('承諾沒勾就不能送出', () => {
  for (const commitments of [[false], [], undefined]) bad({ commitments }, /承諾/);
});

test('名稱、貓狗、到家日期必填', () => {
  bad({ name: '  ' }, /名稱/);
  bad({ name: '字'.repeat(31) }, /名稱/);
  bad({ species: '' }, /貓或狗/);
  bad({ adopted_on: '' }, /到家日期/);
  bad({ adopted_on: '2026-13-40' }, /到家日期/);
});

test('年齡和體重超出範圍', () => {
  for (const age of ['-1', 'abc', '41']) bad({ age }, /年齡|幾歲/);
  for (const weight of ['0', '100', 'x']) bad({ weight }, /體重/);
});

test('緊急照顧人姓名和電話要一起填', () => {
  bad({ contact_name: '阿美' }, /電話/);
  bad({ contact_phone: '0912' }, /姓名/);
  bad({ contact_name: '阿美', contact_phone: '1'.repeat(31) }, /緊急照顧人/);
});

test('年齡換成生日，換回來是同樣的歲數', () => {
  assert.equal(birthdayFromAge('', '2026-12-23'), null);
  for (const n of [1, 3, 4, 10]) assert.equal(ageText(birthdayFromAge(String(n), '2026-12-23'), '2026-12-23'), `${n} 歲`);
  assert.equal(ageText(birthdayFromAge('0.5', '2026-12-23'), '2026-12-23'), '6 個月');
});
