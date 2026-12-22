// 建立寵物檔案的檢查和換算
import { COMMITMENTS } from '../content.js';
import { addDays } from '../util.js';
import { errText } from '../errors.js';
import { isMissing } from './account.js';

const text = (v) => String(v ?? '').trim();

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && addDays(v, 0) === v;

// 空白代表沒填；有填就要是範圍內的數字
const outside = (v, ok) => text(v) !== '' && !ok(Number(text(v)));

// commitments 是每個承諾框有沒有勾。回傳錯誤訊息，填好就回傳 null
export function validatePet({ name, species, adopted_on, commitments, age, weight, contact_name, contact_phone }) {
  if (!text(name) || text(name).length > 30) return '請填寵物名稱（30 個字以內）';
  if (species !== 'cat' && species !== 'dog') return '請選貓或狗';
  if (outside(age, (n) => n >= 0 && n <= 40)) return '年齡請填 0 到 40 之間的數字';
  if (outside(weight, (n) => n >= 0.1 && n <= 99)) return '體重請填 0.1 到 99 公斤';
  if (!isDate(text(adopted_on))) return '請填到家日期';
  const contact = [text(contact_name), text(contact_phone)];
  if (contact[0] && !contact[1]) return '請填緊急照顧人的電話，或把姓名清空';
  if (!contact[0] && contact[1]) return '請填緊急照顧人的姓名，或把電話清空';
  if (contact.some((v) => v.length > 30)) return '緊急照顧人的姓名和電話各 30 個字以內';
  if (COMMITMENTS.some((_, i) => !commitments?.[i])) return '請先勾選下面的承諾';
  return null;
}

// 「它今年幾歲」換成大約的生日；沒填回傳 null
export function birthdayFromAge(age, today) {
  return text(age) === '' ? null : addDays(today, -Math.round(Number(text(age)) * 365.25));
}

// 建檔失敗時給使用者看的訊息。資料庫還沒更新時，重試也沒用，就說準備中
export const profileError = (err) => (isMissing(err) ? '建立檔案功能準備中，請稍後再試' : errText(err));

// 寵物、承諾、緊急照顧人要嘛全部存好，要嘛不留下寵物。
// 照片是選填：photo() 回傳縮好的圖，失敗不影響檔案
export async function createProfile(db, { pet, items, contact, photo }) {
  const saved = await db.savePet(pet);
  try {
    await db.saveCommitment(saved.id, items);
    if (contact) await db.saveEmergencyContact(contact);
  } catch (err) {
    // 刪寵物會連承諾一起刪掉。刪除也失敗就只能丟出原本的錯誤
    await db.deletePet(saved.id).catch((e) => console.error(e));
    throw err;
  }
  if (!photo) return { pet: saved, photoFailed: false };
  try {
    const photo_url = await db.uploadPetPhoto(saved.id, await photo());
    return { pet: await db.savePet({ id: saved.id, photo_url }).then((p) => ({ ...saved, ...p })), photoFailed: false };
  } catch (err) {
    console.error(err);
    return { pet: saved, photoFailed: true };
  }
}

// 縮到長邊不超過 max，不放大
export function fitWithin(width, height, max) {
  const scale = Math.min(1, max / Math.max(width, height));
  return [width, height].map((n) => Math.max(1, Math.round(n * scale)));
}
