import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryOf, loadEquipped, toggleEquipped } from '../js/logic/cosmetics.js';

const memory = () => {
  const data = new Map();
  return (key, value) => (value === undefined ? data.get(key) ?? null : void data.set(key, value));
};

test('外觀分三類，畢業證書不能裝備', () => {
  assert.equal(categoryOf('sticker-fish'), 'sticker');
  assert.equal(categoryOf('frame-bow'), 'frame');
  assert.equal(categoryOf('theme-lilac'), 'theme');
  assert.equal(categoryOf('certificate'), null);
});

test('每類只能用一個；再點一次取下；不同帳號分開', () => {
  const store = memory();
  toggleEquipped(store, 'u1', 'sticker-fish');
  toggleEquipped(store, 'u1', 'frame-bow');
  toggleEquipped(store, 'u1', 'sticker-bone');
  toggleEquipped(store, 'u1', 'certificate');
  assert.deepEqual(loadEquipped(store, 'u1'), { sticker: 'sticker-bone', frame: 'frame-bow' });
  toggleEquipped(store, 'u1', 'sticker-bone');
  assert.deepEqual(loadEquipped(store, 'u1'), { frame: 'frame-bow' });
  assert.deepEqual(loadEquipped(store, 'u2'), {});
});

test('儲存的內容壞掉就當沒裝備', () => {
  for (const bad of ['{', 'null', '[1]', '{"sticker":"frame-bow","frame":5}']) {
    assert.deepEqual(loadEquipped(() => bad, 'u1'), {}, bad);
  }
});
