// 相簿：照片只放在 Storage（資料表沒有照片欄位）
import { downscale } from './photo.js';

const FIRST = 'first.jpg';

export async function addPhoto(db, petId, file, { first = false, shrink = downscale, now = Date.now } = {}) {
  return db.uploadAlbumPhoto(petId, first ? FIRST : `${now()}.jpg`, await shrink(file));
}

// 資料庫更新（004）還沒套用：沒有 bucket 或沒有權限規則
export const isStorageMissing = (err) => /bucket not found|row-level security/i.test(err?.message ?? '');

// stored 是這支手機記下的網址（帶版本號，換照片後才不會顯示舊的）
export function firstPhoto(list, stored) {
  return stored || list.find((p) => p.name === FIRST)?.url || null;
}
