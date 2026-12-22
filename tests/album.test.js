import test from 'node:test';
import assert from 'node:assert/strict';
import { addPhoto, isStorageMissing, firstPhoto } from '../js/logic/album.js';

test('上傳到相簿：先縮圖，檔名用時間或 first', async () => {
  const calls = [];
  const db = { uploadAlbumPhoto: async (...a) => { calls.push(a); return { name: a[1], url: 'u' }; } };
  const shrink = async (f) => `small:${f}`;
  await addPhoto(db, 'p', 'a', { shrink, now: () => 123 });
  await addPhoto(db, 'p', 'b', { shrink, first: true });
  assert.deepEqual(calls, [['p', '123.jpg', 'small:a'], ['p', 'first.jpg', 'small:b']]);
});

test('還沒建 bucket 的錯誤認得出來', () => {
  assert.ok(isStorageMissing({ message: 'Bucket not found', statusCode: '404' }));
  assert.ok(!isStorageMissing(new TypeError('Failed to fetch')));
});

test('第一天的照片：清單裡的 first.jpg，手機記的版本優先', () => {
  const list = [{ name: '1.jpg', url: 'a' }, { name: 'first.jpg', url: 'f' }];
  assert.equal(firstPhoto(list, null), 'f');
  assert.equal(firstPhoto(list, 'f?v=2'), 'f?v=2');
  assert.equal(firstPhoto([], null), null);
});
