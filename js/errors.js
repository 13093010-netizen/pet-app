// 把 Supabase 的錯誤訊息換成看得懂的中文
export function errText(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return '電子郵件或密碼不正確';
  if (/already registered|already exists/i.test(m)) return '這個電子郵件已經註冊過了，請直接登入';
  if (/Email not confirmed/i.test(m)) return '請先到信箱點確認信，再回來登入';
  if (/Password should be at least/i.test(m)) return '密碼至少要 6 個字元';
  if (/rate limit/i.test(m)) return '嘗試太多次了，請稍等幾分鐘再試';
  if (/food_g|water_ml|urine_count|stool|amount_g|last_done|alarm|public\.checks|food_kcal|food_switch|kind/i.test(m)) return '新版功能需要先在 Supabase 執行 003_new_design.sql';
  if (/Failed to fetch|NetworkError/i.test(m)) return '連不上網路，請確認網路後再試';
  return `發生錯誤：${m}`;
}
