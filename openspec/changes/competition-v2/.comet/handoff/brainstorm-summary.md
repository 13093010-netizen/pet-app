# Design brainstorm — competition-v2

## 已確認（使用者 2026-12-22）
- 程式結構採方案 A：一個畫面一個 ES module（js/views/*.js），app.js 只留路由與共用外殼；判斷邏輯與燈號合併放 js/logic/，純函式。
- 使用者目前用手機，無法部署：AI 層照規格寫（Edge Function triage-ai），但前端以「AI 未設定或失敗 → 只用規則」為正常路徑；金鑰與部署留待使用者回到筆電。
- 測試：Node 內建 `node --test`，零依賴，先覆蓋 rules.js、燈號合併、緊急入口、評估計分。（Claude 的決定，使用者未反對）

## 沿用 design.md 決策 1–10（已在 Open 確認）
PWA + Supabase、tokens.css、Edge Function + Haiku、前端 max(rule, AI)、舊狀態對應、緊急入口不經 AI、Web Push + pg_cron、Web Speech、先評估後登入、心情分數 RLS。

## 候選（待 Design 確認）
- 無 Spec Patch。
- 風險：拆檔第一天成本；GitHub Pages 需無打包工具 → 原生 ES modules 已可用。
