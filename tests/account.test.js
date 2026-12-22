import test from 'node:test';
import assert from 'node:assert/strict';
import { exportData, deleteMyData, EXPORT_TABLES, DELETE_TABLES } from '../js/logic/account.js';

function fake({ tables = {}, files = {}, errors = {} } = {}) {
  const log = [];
  const sb = {
    from(t) {
      let del = false;
      const q = {
        select: () => q,
        range: async (a, b) => (errors[t] ? { data: null, error: errors[t] } : { data: (tables[t] ?? []).slice(a, b + 1), error: null }),
        delete: () => { del = true; return q; },
        not: async () => { if (del && !errors[t]) log.push(`delete ${t}`); return { error: errors[t] ?? null }; },
      };
      return q;
    },
    storage: { from: () => ({
      list: async (dir) => ({ data: (files[dir] ?? []), error: null }),
      remove: async (paths) => { log.push(`remove ${paths.join(',')}`); return { error: null }; },
    }) },
  };
  return { sb, log };
}

test('匯出：每個資料表都撈，超過一頁也撈完，還沒建的表略過', async () => {
  const many = Array.from({ length: 2300 }, (_, i) => ({ i }));
  const { sb } = fake({ tables: { daily_logs: many, pets: [{ id: 'p' }] }, errors: { consents: { code: 'PGRST205' } } });
  const data = await exportData(sb);
  assert.equal(data.daily_logs.length, 2300);
  assert.deepEqual(data.pets, [{ id: 'p' }]);
  assert.ok(!('consents' in data));
  assert.equal(Object.keys(data).length, EXPORT_TABLES.length - 1);
});

test('匯出：其他錯誤往外丟，不給不完整的檔案', async () => {
  const { sb } = fake({ errors: { pets: { code: '500' } } });
  await assert.rejects(exportData(sb));
});

test('刪除：先刪照片（含相簿），寵物最後刪，略過還沒建的表', async () => {
  const { sb, log } = fake({
    tables: { pets: [{ id: 'p1' }] },
    files: { u1: [{ name: 'p1.jpg', id: 'x' }, { name: 'album', id: null }], 'u1/album/p1': [{ name: 'a.jpg', id: 'y' }] },
    errors: { consents: { code: '42P01' } },
  });
  await deleteMyData(sb, 'u1');
  assert.equal(log[0], 'remove u1/p1.jpg,u1/album/p1/a.jpg');
  assert.equal(log.at(-1), 'delete pets');
  assert.equal(log.length, 1 + DELETE_TABLES.length - 1);
});

test('刪除：出錯就停下來，不刪寵物', async () => {
  const { sb, log } = fake({ errors: { readiness: { code: '500' } } });
  await assert.rejects(deleteMyData(sb, 'u1'));
  assert.ok(!log.includes('delete pets'));
});
