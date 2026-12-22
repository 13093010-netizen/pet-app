// 各畫面共用的資料。由 app.js 載入，畫面模組只讀
import { store } from './util.js';

export const S = { session: null, pets: [], pet: null, points: 0 };

export function selectPet(id) {
  // 沒有指定就用最新建立的那隻（listPets 依建立時間排序）
  S.pet = S.pets.find((p) => p.id === id) || S.pets.at(-1) || null;
  if (S.pet) store('petId', S.pet.id);
}

export function setPets(pets, preferId) {
  S.pets = pets;
  selectPet(preferId || store('petId'));
}

export function clearUser() {
  S.pets = [];
  S.pet = null;
  S.points = 0;
  store('petId', null);
}
