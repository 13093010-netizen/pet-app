// 寵物照片：縮圖、上傳、把網址存回寵物
import { fitWithin } from './pet.js';

// 上傳前縮成最多 512px 的 JPEG
export async function downscale(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const [width, height] = fitWithin(bitmap.width, bitmap.height, 512);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; // 透明背景轉 JPEG 會變黑
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('toBlob'))), 'image/jpeg', 0.85));
}

// 換照片：檔名固定，所以網址後面加版本，手機才不會一直顯示舊照片
export async function changePetPhoto(db, pet, file, { shrink = downscale, now = Date.now } = {}) {
  const url = await db.uploadPetPhoto(pet.id, await shrink(file));
  const photo_url = `${url}?v=${now()}`;
  const saved = await db.savePet({ id: pet.id, photo_url });
  return { ...pet, ...saved };
}
