---
comet_change: competition-v2
role: technical-design
canonical_spec: openspec
---

# Design

## Context

- 動機見 proposal.md 的 Why；需求見 `specs/`。
- 既有程式：GitHub `pet-app`，純前端 PWA（`index.html`、`js/app.js` 1,261 行、`js/rules.js`、`js/content.js`、`js/db.js`），部署在 GitHub Pages，資料存在 Supabase（Auth + Postgres，含 RLS）。第 35 條提示文字已在 `content.js` 中。
- `rules.js` 已能以寵物前 7 天平均為基準，回傳 none／calm／watch／vet／urgent。
- UI：朋友負責 Figma，目前是草稿，之後會給新版；程式端由使用者負責。
- 交件：2027/1/6 17:00 前上傳 PDF 簡報；app 用來支撐 Demo 頁（截圖、錄影、試用網址）。

## Goals / Non-Goals

**Goals:**
- 在不重寫資料層的前提下，把畫面換成新設計，並加上 AI 判斷層
- 新版 UI 到來時，只需改樣式變數與元件，不動邏輯
- 所有健康建議路徑都能證明符合第 33、35 條

**Non-Goals:**
- 不做原生 App（iOS／Android）
- 不在 app 內串接地圖 API 或維護醫院資料
- 不做多隻寵物、記帳、老年照護
- 不訓練或微調任何模型

## Decisions

### 1. 沿用 PWA + Supabase，只換畫面層
保留 `db.js`、`rules.js`、`content.js`，重寫 `app.js` 的畫面。
- 替代方案：改用 React／Flutter 重寫 → 16 天內風險太高，且使用者熟悉 HTML/CSS。

### 2. 樣式集中在 `tokens.css`
所有顏色、字級、圓角、間距都用 CSS 變數；元件 class 對應 Figma 畫面名稱（主業、求助、回顧、紀錄、個人設定）。新版 UI 到來時照 Figma 原樣替換，任何偏離設計的地方要標註並告知，不默默修改。
- 替代方案：引入 UI 框架 → 和 Figma 對齊更難。

### 3. AI 經由 Supabase Edge Function 呼叫 Claude Haiku
前端呼叫 Edge Function `triage-ai`，由它帶伺服器端金鑰呼叫 Claude API。Edge Function 同時負責：
- 依使用者 id 計算當日用量（`ai_usage` 表），超過 20 次直接回傳「僅規則」
- 過濾禁用字眼，命中時丟棄 AI 回答
- 設定逾時（建議 8 秒），逾時回傳「僅規則」
- 替代方案：前端直接呼叫 API → 金鑰外洩；另架 Node 伺服器 → 多一個要維運的服務。

### 4. 燈號合併在前端完成，AI 只回傳結構化結果
Edge Function 要求模型輸出 JSON：`{ level: "green"|"yellow"|"red", reasons: [...], todo: [...], see_vet_if: [...] }`。前端計算 `final = max(ruleLevel, aiLevel)`；規則為 `none` 時以黃燈為下限。燈號判斷不使用模型的自由文字。
- 替代方案：讓模型直接決定燈號 → 無法保證「只能往上調」。

### 5. 舊狀態對應
`calm`、`watch` 對應綠燈；`vet` 對應黃燈；`urgent` 對應紅燈；`none` 不給燈號（資料不足，交給追問與 AI，下限黃燈）。

### 6. 緊急入口不經 AI
緊急症狀清單寫在 `rules.js`，前端直接產生紅燈結果卡，不呼叫 Edge Function，確保離線或 AI 故障時仍可用。

### 7. 推播提醒用 Web Push + Supabase 排程
`reminders` 表存提醒設定；Supabase 排程（pg_cron）每 5 分鐘找出到期提醒，由 Edge Function `send-push` 以 Web Push 送出（VAPID 金鑰存伺服器端）。
- 替代方案：只用前端本地通知 → app 沒開就不會提醒。

### 8. 語音輸入用瀏覽器內建 Web Speech API
不支援時隱藏麥克風，改為打字。

### 9. 評估可先不登入
未登入時評估答案存在 localStorage（包 try/catch）；註冊成功後寫入 `readiness` 表並清除本地資料。

### 10. 心情分數隱私
`mood_checkins` 表以 RLS 限制只有本人可讀寫；成效統計用 SECURITY DEFINER 的 SQL 函式只回傳彙總平均，不回傳個別列。

### 11. 一個畫面一個檔案（2026-12-22 確認）
`js/app.js` 只保留路由、共用外殼（nav、topbar、toast、disclaimer）；每個畫面一個 ES module 放 `js/views/`（assess、home、help、result、record、review、settings…），判斷與合併邏輯放 `js/logic/`（`triage.js`、`merge.js`、`emergency.js`、`assess-score.js`），皆為純函式。原生 ES modules，不加打包工具，GitHub Pages 直接可用。
- 替代方案：在原檔直接改 → 檔案超過兩千行，套新 UI 易改壞；改用 React → 16 天內風險過高。

### 12. AI 層可插拔，規則判斷為預設路徑
`js/logic/ai-client.js` 在 `config.js` 沒有設定 AI 端點、未登入、逾時或回傳錯誤時一律回傳 `null`，結果卡照規則燈號顯示並標「本次僅依規則判斷」。Edge Function 程式碼與 SQL 先寫好放在 repo；部署與設定 `ANTHROPIC_API_KEY` 需使用者在筆電上操作，不阻擋其他功能。

### 13. 自動測試
用 Node 內建 `node --test`（零依賴），測 `js/logic/` 的純函式：舊狀態對應、`max(rule, AI)` 只能往上調、規則為 none 時下限黃燈、緊急症狀直接紅燈、貓疼痛徵兆至少黃燈、評估高風險轉補強清單。畫面以手動走查與 Demo 錄影驗收。

### 新增或調整的資料表（概要）
沿用並擴充既有的 `pets`、`readiness`（評估）、`daily_logs`、`checks`（求助紀錄）、`reminders`、`mood_checkins`（心情與擔心程度）；`expenses` 保留資料、拿掉畫面入口。新增 `commitments`（勾選時間）、`emergency_contacts`、`daily_tasks_done`、`push_subscriptions`、`ai_usage`、`consents`、`points_ledger`、`donation_progress`。每張表都要有 RLS。

## Risks / Trade-offs

- [AI 回答錯誤或語氣保證] → 燈號只取結構化欄位且只能往上調；禁用字眼過濾；每張卡都有就醫出口與第 35 條文字。
- [iPhone 推播限制，必須加入主畫面] → 首次開啟顯示安裝教學；未允許通知時提醒仍出現在主頁。
- [Web Speech API 在部分瀏覽器不支援] → 自動改成打字。
- [API 費用被濫用] → 每人每天 20 次上限，Edge Function 驗證登入身分。
- [新版 UI 晚到，時程壓縮] → 邏輯先用草稿畫面完成，樣式集中在 tokens，套 UI 只改 CSS 與元件標記。
- [規則表內容未經獸醫審核] → 每條規則註明出處；簡報寫明上線前請獸醫審核。
- [16 天時程很緊] → 依 tasks.md 的優先順序，求助頁與評估分支先完成，確保 Demo 頁可展示。

## Migration Plan

1. 新增資料表與 RLS 的 SQL 存成 `supabase/004_competition_v2.sql`，在 Supabase SQL Editor 執行；不刪除既有的記帳資料表，只拿掉畫面入口。
2. 部署 Edge Functions（`triage-ai`、`send-push`），在 Supabase 設定 `ANTHROPIC_API_KEY` 與 VAPID 金鑰。
3. 推到 GitHub `main`，GitHub Pages 自動更新；`sw.js` 的 `VERSION` 加 1 以更新快取。
4. 回復方式：GitHub 回到上一個 commit；新資料表不影響舊版運作。

## Open Questions

- 費用參考區間的資料來源（哪些公開資料或醫院價目）：不影響架構，內容階段再決定。
- 30 天每日任務的確切文字：由草稿產生後讓使用者修改，不影響架構。
