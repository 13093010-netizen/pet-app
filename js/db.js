// 和 Supabase 溝通的所有函式都放在這裡
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { addDays } from './util.js';
import { authStorage } from './logic/auth-storage.js';
import { pointsSum } from './logic/journey.js';

export const configured = Boolean(SUPABASE_URL && SUPABASE_KEY);

// 有些瀏覽器連「讀取 localStorage 這個物件」都會丟錯
const webStorage = (name) => {
  try { return window[name]; } catch { return null; }
};

export const sb = configured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: authStorage(webStorage('localStorage'), webStorage('sessionStorage')) },
    })
  : null;

function check({ data, error }) {
  if (error) throw error;
  return data;
}

// ---------- 帳號 ----------
export async function getSession() {
  const { data } = await sb.auth.getSession();
  return data.session;
}
export function onAuthChange(cb) {
  sb.auth.onAuthStateChange((_event, session) => cb(session));
}
export async function signUp(email, password) {
  return check(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }));
}
export async function signIn(email, password) {
  return check(await sb.auth.signInWithPassword({ email, password }));
}
export async function signOut() {
  await sb.auth.signOut();
}

// ---------- 寵物 ----------
export async function listPets() {
  return check(await sb.from('pets').select('*').order('created_at'));
}
export async function savePet(pet) {
  if (pet.id) {
    const { id, ...rest } = pet;
    return check(await sb.from('pets').update(rest).eq('id', id).select().single());
  }
  return check(await sb.from('pets').insert(pet).select().single());
}

export async function deletePet(id) {
  return check(await sb.from('pets').delete().eq('id', id));
}

// 照片放在自己帳號的資料夾：pet-photos/<user id>/<pet id>.jpg
export async function uploadPetPhoto(petId, blob) {
  const { user } = await getSession();
  const path = `${user.id}/${petId}.jpg`;
  const bucket = sb.storage.from('pet-photos');
  check(await bucket.upload(path, blob, { upsert: true, contentType: 'image/jpeg' }));
  return bucket.getPublicUrl(path).data.publicUrl;
}

// 相簿：pet-photos/<user id>/album/<pet id>/<檔名>
async function albumDir(petId) {
  const { user } = await getSession();
  return `${user.id}/album/${petId}`;
}
export async function listAlbum(petId) {
  const dir = await albumDir(petId);
  const bucket = sb.storage.from('pet-photos');
  const files = check(await bucket.list(dir, { limit: 200, sortBy: { column: 'name', order: 'desc' } }));
  // 同名覆蓋時網址不變，所以加上更新時間
  return files.filter((f) => f.name.endsWith('.jpg')).map((f) => ({
    name: f.name, url: `${bucket.getPublicUrl(`${dir}/${f.name}`).data.publicUrl}?v=${Date.parse(f.updated_at) || 0}`,
  }));
}
export async function uploadAlbumPhoto(petId, name, blob) {
  const path = `${await albumDir(petId)}/${name}`;
  const bucket = sb.storage.from('pet-photos');
  check(await bucket.upload(path, blob, { upsert: true, contentType: 'image/jpeg' }));
  return { name, url: `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}` };
}

// ---------- 飼主承諾、緊急照顧人 ----------
export async function saveCommitment(petId, items) {
  const row = { pet_id: petId, items, checked_at: new Date().toISOString() };
  return check(await sb.from('commitments').upsert(row, { onConflict: 'pet_id' }).select().single());
}
export async function saveEmergencyContact({ name, phone }) {
  return check(await sb.from('emergency_contacts').upsert({ name, phone }, { onConflict: 'user_id' }).select().single());
}

export async function getEmergencyContact() {
  return check(await sb.from('emergency_contacts').select('*').maybeSingle());
}

// ---------- 每日紀錄 ----------
export async function listLogs(petId, fromDate, limit = 60) {
  let q = sb.from('daily_logs').select('*').eq('pet_id', petId).order('log_date', { ascending: false });
  if (fromDate) q = q.gte('log_date', fromDate);
  return check(await q.limit(limit));
}
export async function getLog(petId, date) {
  return check(await sb.from('daily_logs').select('*').eq('pet_id', petId).eq('log_date', date).maybeSingle());
}
export async function saveLog(log) {
  return check(await sb.from('daily_logs').upsert(log, { onConflict: 'pet_id,log_date' }).select().single());
}

// ---------- 提醒 ----------
export async function listReminders(petId) {
  return check(await sb.from('reminders').select('*').eq('pet_id', petId).order('next_date').order('remind_time'));
}
export async function saveReminder(r) {
  if (r.id) {
    const { id, ...rest } = r;
    return check(await sb.from('reminders').update(rest).eq('id', id).select().single());
  }
  return check(await sb.from('reminders').insert(r).select().single());
}
export async function deleteReminder(id) {
  return check(await sb.from('reminders').delete().eq('id', id));
}

export async function savePushSubscription(row) {
  return check(await sb.from('push_subscriptions').upsert(row, { onConflict: 'user_id,endpoint' }));
}

// 新寵物的預設提醒：依餵食計畫排餐，加上清貓砂或散步、每月驅蟲
export async function seedReminders(pet, today, plan) {
  const meals = plan ? plan.meals : [{ time: '08:00', g: null }, { time: '19:00', g: null }];
  const mealName = (t) => ({ '08:00': '早餐', '12:00': '午餐', '13:00': '午餐', '17:00': '晚餐', '19:00': '晚餐', '22:00': '宵夜' }[t] || '一餐');
  const rows = meals.map((m) => ({
    kind: 'feed', title: `餵${mealName(m.time)}`, amount_g: m.g, look: '看看有沒有吃完',
    freq: 'daily', remind_time: m.time, next_date: today,
  }));
  if (pet.species === 'dog') rows.push({ kind: 'walk', title: '散步', look: '順便看看便便', freq: 'daily', remind_time: '18:30', next_date: today });
  else rows.push({ kind: 'litter', title: '清貓砂', look: '順便數尿塊', freq: 'daily', remind_time: '21:00', next_date: today });
  rows.push({ kind: 'deworm', title: '體內外驅蟲', look: '每月一次', freq: 'monthly', remind_time: null, next_date: addDays(today, 14), alarm: false });
  return check(await sb.from('reminders').insert(rows.map((r) => ({ ...r, pet_id: pet.id }))));
}

// ---------- 準備度評估 ----------
export async function saveReadiness(answers, score) {
  return check(await sb.from('readiness').insert({ answers, score }).select().single());
}
export async function lastReadiness() {
  return check(await sb.from('readiness').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle());
}

// ---------- 每日任務、點數 ----------
// 點數只能透過資料庫函式增減。回傳這次加了幾點（10 或 0）
export async function markTaskDone(petId, day, idx) {
  return check(await sb.rpc('award_task_points', { p_pet: petId, p_day: day, p_idx: idx }));
}
export async function listTasksDone(petId) {
  return check(await sb.from('daily_tasks_done').select('day, idx').eq('pet_id', petId));
}
export async function pointsBalance() {
  return pointsSum(check(await sb.from('points_ledger').select('delta')));
}
// 點數的每一筆（算餘額、累積點數、已兌換的外觀）
export async function pointsRows() {
  return check(await sb.from('points_ledger').select('delta, reason'));
}
export async function donationTotal() {
  const row = check(await sb.from('donation_progress').select('total').eq('id', 1).maybeSingle());
  return Number(row?.total ?? 0);
}
export async function donatePoints(n) {
  return check(await sb.rpc('donate_points', { n }));
}
export async function redeemCosmetic(item, cost) {
  return check(await sb.rpc('redeem_cosmetic', { item, cost }));
}

// ---------- 同意紀錄 ----------
// true 同意、false 不同意、null 還沒問過
export async function getConsent(kind) {
  return check(await sb.from('consents').select('granted').eq('kind', kind).maybeSingle())?.granted ?? null;
}
export async function saveConsent(kind, granted) {
  const row = { kind, granted, updated_at: new Date().toISOString() };
  return check(await sb.from('consents').upsert(row, { onConflict: 'user_id,kind' }));
}

export async function listMoods() {
  return check(await sb.from('mood_checkins').select('*').order('week_start'));
}

// ---------- 花費記帳 ----------
export async function listExpenses(petId, from, to) {
  return check(
    await sb.from('expenses').select('*').eq('pet_id', petId).gte('spent_on', from).lte('spent_on', to)
      .order('spent_on', { ascending: false }).order('created_at', { ascending: false }),
  );
}
export async function saveExpense(e) {
  if (e.id) {
    const { id, ...rest } = e;
    return check(await sb.from('expenses').update(rest).eq('id', id).select().single());
  }
  return check(await sb.from('expenses').insert(e).select().single());
}
export async function deleteExpense(id) {
  return check(await sb.from('expenses').delete().eq('id', id));
}

// ---------- 「牠這樣正常嗎？」紀錄 ----------
export async function saveCheck(row) {
  return check(await sb.from('checks').insert(row).select().single());
}
export async function listChecks(petId, limit = 5) {
  return check(await sb.from('checks').select('*').eq('pet_id', petId).order('created_at', { ascending: false }).limit(limit));
}
export async function getCheck(id) {
  return check(await sb.from('checks').select('*').eq('id', id).maybeSingle());
}
