import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePet, birthdayFromAge, createProfile, fitWithin, profileError } from '../js/logic/pet.js';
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

const fakeDb = (fail = []) => {
  const calls = [];
  const fn = (name, result) => async (...args) => {
    calls.push([name, ...args]);
    if (fail.includes(name)) throw new Error(name);
    return result?.(...args);
  };
  return {
    calls,
    names: () => calls.map((c) => c[0]),
    db: {
      savePet: fn('savePet', (pet) => ({ id: 'p1', ...pet })),
      deletePet: fn('deletePet'),
      saveCommitment: fn('saveCommitment'),
      saveEmergencyContact: fn('saveEmergencyContact'),
      uploadPetPhoto: fn('uploadPetPhoto', () => 'https://x/p1.jpg'),
    },
  };
};
const profile = { pet: { name: '小橘' }, items: ['承諾'], contact: { name: '阿美', phone: '09' } };

test('createProfile：依序存寵物、承諾、緊急照顧人', async () => {
  const f = fakeDb();
  const { pet, photoFailed } = await createProfile(f.db, profile);
  assert.deepEqual(f.names(), ['savePet', 'saveCommitment', 'saveEmergencyContact']);
  assert.equal(pet.id, 'p1');
  assert.equal(photoFailed, false);
});

test('createProfile：承諾或照顧人存失敗就刪掉剛建的寵物', async () => {
  for (const step of ['saveCommitment', 'saveEmergencyContact']) {
    const f = fakeDb([step]);
    await assert.rejects(createProfile(f.db, { ...profile, photo: async () => 'blob' }), new RegExp(step));
    assert.deepEqual(f.calls.at(-1), ['deletePet', 'p1'], step);
    assert.ok(!f.names().includes('uploadPetPhoto'), step);
  }
});

test('createProfile：刪除也失敗時，丟出原本的錯誤', async () => {
  const f = fakeDb(['saveCommitment', 'deletePet']);
  await assert.rejects(createProfile(f.db, profile), /saveCommitment/);
});

test('createProfile：寵物本身存失敗，不刪任何東西', async () => {
  const f = fakeDb(['savePet']);
  await assert.rejects(createProfile(f.db, profile), /savePet/);
  assert.deepEqual(f.names(), ['savePet']);
});

test('createProfile：照片上傳後把網址存到寵物上', async () => {
  const f = fakeDb();
  const { pet, photoFailed } = await createProfile(f.db, { ...profile, contact: null, photo: async () => 'blob' });
  assert.deepEqual(f.names(), ['savePet', 'saveCommitment', 'uploadPetPhoto', 'savePet']);
  assert.deepEqual(f.calls[2], ['uploadPetPhoto', 'p1', 'blob']);
  assert.deepEqual(f.calls[3], ['savePet', { id: 'p1', photo_url: 'https://x/p1.jpg' }]);
  assert.equal(photoFailed, false);
  assert.equal(pet.name, '小橘');
});

test('createProfile：照片縮圖或上傳失敗，寵物照樣留著', async () => {
  const bad = async () => { throw new Error('decode'); };
  for (const [fail, photo] of [[['uploadPetPhoto'], async () => 'blob'], [[], bad]]) {
    const f = fakeDb(fail);
    const { pet, photoFailed } = await createProfile(f.db, { ...profile, photo });
    assert.equal(photoFailed, true);
    assert.equal(pet.id, 'p1');
    assert.ok(!f.names().includes('deletePet'));
  }
});

test('fitWithin：長邊最多 512，不放大', () => {
  assert.deepEqual(fitWithin(4032, 3024, 512), [512, 384]);
  assert.deepEqual(fitWithin(3024, 4032, 512), [384, 512]);
  assert.deepEqual(fitWithin(300, 200, 512), [300, 200]);
  assert.deepEqual(fitWithin(5000, 2, 512), [512, 1]);
});

test('資料表或函式還沒建好時，顯示準備中而不是英文錯誤', () => {
  for (const code of ['42P01', 'PGRST205', 'PGRST202', '42883']) {
    const err = { code, message: "Could not find the table 'public.commitments' in the schema cache" };
    assert.equal(profileError(err), '建立檔案功能準備中，請稍後再試', code);
  }
});

test('其他錯誤照原本的訊息', () => {
  assert.equal(profileError(new Error('Failed to fetch')), '連不上網路，請確認網路後再試');
});
