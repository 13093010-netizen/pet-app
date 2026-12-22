// 匯出、刪除自己的資料。哪些列看得到、刪得掉由資料庫的 RLS 決定，只會是自己的

// 資料庫還沒跑到最新版：沒有表、沒有函式或沒有欄位
const MISSING = new Set(['42P01', 'PGRST205', 'PGRST202', '42883', '42703', 'PGRST204']);
export const isMissing = (err) => MISSING.has(err?.code);

export const EXPORT_TABLES = [
  'pets', 'daily_logs', 'reminders', 'mood_checkins', 'readiness', 'expenses', 'checks',
  'commitments', 'emergency_contacts', 'consents', 'daily_tasks_done', 'push_subscriptions', 'points_ledger', 'ai_usage',
];
// 點數和 AI 使用次數用戶端刪不掉。寵物放最後：刪寵物會連它的紀錄一起刪
export const DELETE_TABLES = [
  'mood_checkins', 'readiness', 'emergency_contacts', 'consents', 'push_subscriptions',
  'daily_logs', 'reminders', 'expenses', 'checks', 'commitments', 'pets',
];

const PAGE = 1000;

export async function exportData(sb) {
  const out = {};
  for (const table of EXPORT_TABLES) {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb.from(table).select('*').range(from, from + PAGE - 1);
      if (error) {
        if (isMissing(error)) break;
        throw error;
      }
      rows.push(...data);
      if (data.length < PAGE) { out[table] = rows; break; }
    }
  }
  return out;
}

async function listFiles(bucket, dir) {
  const { data, error } = await bucket.list(dir, { limit: PAGE });
  if (error) throw error;
  return data;
}

// 照片在 <user id>/<pet id>.jpg 和 <user id>/album/<pet id>/
async function deletePhotos(sb, userId) {
  const bucket = sb.storage.from('pet-photos');
  const paths = (await listFiles(bucket, userId)).filter((f) => f.id).map((f) => `${userId}/${f.name}`);
  const { data: pets, error } = await sb.from('pets').select('id').range(0, PAGE - 1);
  if (error) throw error;
  for (const pet of pets) {
    const dir = `${userId}/album/${pet.id}`;
    paths.push(...(await listFiles(bucket, dir)).filter((f) => f.id).map((f) => `${dir}/${f.name}`));
  }
  if (!paths.length) return;
  const removed = await bucket.remove(paths);
  if (removed.error) throw removed.error;
}

export async function deleteMyData(sb, userId) {
  await deletePhotos(sb, userId);
  for (const table of DELETE_TABLES) {
    // PostgREST 的刪除一定要有條件；每張表都有 id
    const { error } = await sb.from(table).delete().not('id', 'is', null);
    if (error && !isMissing(error)) throw error;
  }
}
