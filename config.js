// 把 Supabase 專案的兩個值填在這裡（Project Settings → API Keys）
// 這兩個值本來就是給網頁公開使用的，安全由資料庫的權限設定（RLS）保護。
// 不要把 service_role / secret key 放在這裡！

export const SUPABASE_URL = 'https://qrgfnsiptdvynistjjqt.supabase.co';
export const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFyZ2Zuc2lwdGR2eW5pc3RqanF0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzkzMzQsImV4cCI6MjEwOTcxNTMzNH0.xUxFOLLs7YxdJcXGZnf6Y1Pz2n8X5y9o-G7jLS_M8AI';

// AI Edge Function 的網址（部署後填 https://<專案代碼>.supabase.co/functions/v1/triage-ai）。
// 留空代表只用規則判斷。AI 服務的金鑰只放在 Supabase secret，不要寫在這裡。
export const AI_ENDPOINT = 'https://qrgfnsiptdvynistjjqt.supabase.co/functions/v1/triage-ai';

// Web Push 的 VAPID 公鑰（私鑰只放 Supabase secret）。留空代表不推播，提醒仍顯示在主頁。
export const VAPID_PUBLIC_KEY = '';
