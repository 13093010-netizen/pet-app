---
change: competition-v2
design-doc: openspec/changes/competition-v2/design.md
base-ref: 0e01fb7415ae31df7bc9963fc7ec2badcaad8195
---

<!-- comet-task-authority: openspec/changes/competition-v2/tasks.md -->

# 毛孩安心指南 competition-v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the 毛孩安心指南 PWA around the competition-v2 specs: a readiness assessment, a 30-day companion journey, help triage (rules first, AI can only raise the level), records and review, reminders, owner wellbeing, and points.

**Architecture:** This is a static PWA on GitHub Pages using native ES modules, with no bundler. `js/app.js` keeps only the router and shared shell. Each screen lives in its own module under `js/views/`. Decision logic lives in pure functions under `js/logic/` and is tested with `node --test`. Data goes through the existing `js/db.js` (Supabase). AI runs through the Supabase Edge Function `triage-ai`. If the function is not deployed or fails, the app falls back to rules only.

**Tech Stack:** HTML/CSS/vanilla JS (ES modules), Supabase (Auth, Postgres + RLS, Edge Functions in Deno, pg_cron), Claude Haiku (server side only), Web Push, Web Speech API, Node ≥ 20 `node --test`.

**Spec:** `openspec/changes/competition-v2/design.md`, plus `openspec/changes/competition-v2/specs/*/spec.md`. Task text and done-state live in `openspec/changes/competition-v2/tasks.md`.

## Global Constraints

- The Article 35 disclaimer is `DISCLAIMER` in `js/content.js`, used verbatim. It must be visible on the same screen as every result card, AI answer, feeding advice, and AI observation. A footer or a link does not count.
- Banned words must not appear in UI copy or AI output: `診斷`, `確診`, `沒事`, `不用看醫生`. The only allowed occurrence is inside `DISCLAIMER`.
- The green-level title is exactly `目前的狀況可以先觀察`, followed by a list headed `出現以下情況請就醫`.
- No pet-food brand names anywhere in the app. The shop page says `捐給收容所` and is labelled `示意`.
- Hex colour values appear only in `css/tokens.css`.
- No bundler and no npm runtime dependencies. `package.json` exists only to set `"type": "module"` and `"test": "node --test tests/"`.
- The Anthropic API key exists only as the Supabase secret `ANTHROPIC_API_KEY`. It never appears in `js/`, `config.js`, or network requests from the page.
- AI is limited to 20 calls per user per day, with an 8-second timeout. AI output schema: `{ level: "green"|"yellow"|"red", reasons: string[], todo: string[], see_vet_if: string[] }`.
- Old state mapping: `calm`/`watch` → green, `vet` → yellow, `urgent` → red, `none` → null (yellow floor).
- Hospital link: `https://www.google.com/maps/search/24小時動物醫院`, opened in a new window.
- The companion period is 30 days. Day N is `daysBetween(adopted_on, today) + 1`. Day ≥ 31 is graduated.
- All UI copy is in Traditional Chinese. When the friend's new Figma arrives, follow it exactly and list any deviation (task 9.1).
- localStorage access is always wrapped in try/catch.

## Review Focus

1. **AI returns malformed JSON, an unknown `level`, or extra prose.** Expected: treat it as no AI result and use rule-only with the note. Test: `parseAiResult` cases in Task 7.
2. **`adopted_on` is in the future, missing, or the pet was added today.** Expected: day 1, not 0 or negative. Test: `journeyDay` cases in Task 8.
3. **localStorage throws (Safari private mode) or the device is offline.** Expected: the assessment still finishes and shows a result, and the emergency entry still shows a red card with no network call. Tests: `pendingAssessment` in Task 3, and `emergencyResult` in Task 2, which takes no I/O.
4. **Logs contain `null` fields, or there are fewer than 3 days of data.** Expected: no crash, the observation list is empty, and the help result floors at yellow when the rules return `none`. Tests: `observations` in Task 9 and `mergeLevel(null, ...)` in Task 2.
5. **The banned-word scan hits `DISCLAIMER` itself (it contains `診斷`).** Expected: the scan excludes exactly that constant. Test: `tests/copy.test.js` in Task 1.

---

### Task 1: Foundation: schema, tokens, module shell, test harness

<!-- comet-task-ref:d5c805c2-05b2-4c06-b1a4-10c9cc2cb1c9 -->
<!-- comet-task-ref:d087dbf2-33da-4a59-97f8-d6c00d089e41 -->
<!-- comet-task-ref:f04d6606-91e7-49a7-a205-c5d3d0adbc6b -->
<!-- comet-task-ref:33241410-e94b-49bc-a6c0-44be7ba7a155 -->

**Files:**
- Create: `supabase/004_competition_v2.sql`, `package.json`, `tests/copy.test.js`, `tests/sql.test.js`, `js/views/` (one stub per tab: `home.js`, `shop.js`, `help.js`, `review.js`, `settings.js`)
- Modify: `js/app.js` (router + shell only), `css/tokens.css`, `css/components.css`, `css/app.css`, `index.html`

**Interfaces:**
- Produces: `js/app.js` exports `shell(body, navOn)`, `topbar(title, back)`, `disclaimer()`, `toast(msg, bad)`, `render(html)`, `go(hash)`. Each view module exports `async function view(arg)` that returns an HTML string, plus an optional `bind(root)`. Routes are `#/home`, `#/shop`, `#/help`, `#/review`, `#/settings`, plus the routes added in later tasks.

- [ ] **Step 1:** Add `package.json` `{ "type": "module", "private": true, "scripts": { "test": "node --test tests/" } }`.
- [ ] **Step 2: Write failing tests.**
  - `tests/copy.test.js` reads every file under `js/` and `index.html`. It asserts that no banned word appears outside the `DISCLAIMER` string literal. It asserts that no hex colour (`/#[0-9a-fA-F]{3,8}\b/` in CSS or inline style) appears outside `css/tokens.css`. It asserts that none of these brand names appear: `Royal Canin`, `皇家`, `希爾思`, `Hill's`, `渴望`, `Orijen`.
  - `tests/sql.test.js` parses `supabase/004_competition_v2.sql`. For each new table (`commitments`, `emergency_contacts`, `daily_tasks_done`, `push_subscriptions`, `ai_usage`, `consents`, `points_ledger`, `donation_progress`), it asserts that a `create table` exists and an `alter table <t> enable row level security` exists.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (the SQL file is missing, and hex colours exist in the CSS and JS).
- [ ] **Step 4:** Write the SQL. Every table has `user_id uuid references auth.users default auth.uid()`, RLS, and own-row policies. `donation_progress` is readable by all and written only through a `security definer` function `donate_points(n int)`. Also write `mood_stats()`, a `security definer` function that returns only `avg(score)` per measurement day. Move all colours into `tokens.css` variables. Split `app.js` into the router plus view stubs. Build the bottom nav with 主頁, 商店, 求助, 回顧, 個人設定. Remove the money (`viewMoney`, `viewCost`) and multi-pet entries from the nav. Leave the files in git history only; do not delete the DB tables.
- [ ] **Step 5:** Run `npm test`. Expected: PASS. Open `index.html` through `python3 -m http.server`. All 5 tabs switch.
- [ ] **Step 6:** Commit with message `foundation: schema 004, tokens, view modules, test harness`.

*User-only follow-up: run the SQL in the Supabase SQL Editor (part of 1.1). This is listed in the hand-off.*

### Task 2: Triage logic: levels, merge, emergency, cat pain

<!-- comet-task-ref:364413c4-4db6-453d-b86f-b782b7d25091 -->
<!-- comet-task-ref:7a851546-34ae-44d3-b0d2-1a483e813e46 -->

**Files:**
- Create: `js/logic/levels.js`, `js/logic/emergency.js`, `tests/levels.test.js`, `tests/emergency.test.js`, `tests/triage.test.js`
- Modify: `js/rules.js` (cat pain rules in `triage`)

**Interfaces:**
- Produces:
  - `levelFromState(state: 'none'|'calm'|'watch'|'vet'|'urgent') -> 'green'|'yellow'|'red'|null`
  - `levelFromTriage(n: 0|1|2) -> 'green'|'yellow'|'red'`
  - `mergeLevel(rule: Level|null, ai: Level|null) -> Level`
  - `EMERGENCY` (array of `{ key, label }`)
  - `emergencyResult(key) -> ResultCard`
  - `ResultCard = { level, title, reasons: string[], todo: string[], seeVetIf: string[], source: 'rule'|'rule+ai'|'emergency', aiNote: string|null }`

- [ ] **Step 1: Write failing tests.**
  - `levelFromState`: `calm`→green, `watch`→green, `vet`→yellow, `urgent`→red, `none`→null.
  - `mergeLevel`:
    - (green, yellow) → yellow
    - (yellow, green) → yellow
    - (null, green) → yellow
    - (null, null) → yellow
    - (red, green) → red
    - (green, null) → green
  - `EMERGENCY` keys are exactly `seizure` 抽搐, `breathing` 呼吸困難, `ingestion` 誤食, `cat_no_urine` 貓咪不尿尿, `vomiting` 持續嘔吐.
  - `emergencyResult('breathing')` returns `level` `red` and `source` `emergency`. Its `todo[0]` contains `24 小時`.
  - `triage(['母雞蹲而且不太動'], 'today', cat, [], today)`, `triage(['叫聲異常'], …)` and `triage(['一直躲起來'], '1-2d', cat, …)` each return level ≥ 1. The same symptom given for a dog does not force ≥ 1.
- [ ] **Step 2:** Run `node --test tests/levels.test.js tests/emergency.test.js tests/triage.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. Severity order is green < yellow < red. In `mergeLevel`, null counts as yellow for `rule`, and null `ai` is ignored. For the cat pain signs, add `母雞蹲而且不太動` and `叫聲異常` to the cat symptom group in `content.js` `askGroups('cat')`. In `triage`, `up(1, …)` when the pet is a cat. `一直躲起來` is raised only when `started`, because it is also an adjustment behaviour.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit with message `logic: level mapping, merge, emergency list, cat pain signs`.

### Task 3: Readiness assessment logic

<!-- comet-task-ref:c36879aa-73a5-4e86-bf6c-cefcb90819fe -->
<!-- comet-task-ref:6c0602a8-2ff7-4fe0-be31-999d137a34a7 -->

**Files:**
- Create: `js/logic/assess.js`, `tests/assess.test.js`
- Modify: `js/content.js` (`READINESS_QUESTIONS`)

**Interfaces:**
- Produces:
  - `questionsFor(arrived: boolean) -> Question[]`
  - `scoreAssessment(answers: Record<key, optionIndex>) -> { percent: number, fixes: { key, text, risk: boolean }[] }`
  - `pendingAssessment.save(obj)`, `.load() -> obj|null`, `.clear()`

These are the 8 questions. Choosing an 8th question is my call. Mark it so the user can edit it.
1. `species`: 貓 / 狗 / 還沒決定. 還沒決定 is removed when `arrived` is true.
2. `time`
3. `budget`
4. `housing`: add the option `租屋，還沒問房東`, risk
5. `family`: add `有人會過敏`, risk
6. `change`: question text `未來一兩年有搬家、換工作、生小孩或感情變化嗎？`
7. `backup`
8. `lifespan`: `你知道牠可能陪你 15 年以上嗎？`

Plus `worry`: `現在想到養牠，你有多擔心？` on a 1–5 scale. It is not scored and is saved as the day-0 worry value.

- [ ] **Step 1: Write failing tests.**
  - `questionsFor(true)` has no `還沒決定` option.
  - `questionsFor(false)` has 8 questions and includes `還沒決定`.
  - The `change` question text includes `搬家、換工作、生小孩或感情變化`.
  - With `housing` set to `租屋，還沒問房東`, `fixes[0].key === 'housing'` and the text includes `房東`.
  - All-best answers give `percent === 100` and `fixes` is empty.
  - `scoreAssessment` never returns a `blocked` field.
  - `pendingAssessment.save` does not throw when `localStorage.setItem` throws (stub `globalThis.localStorage`).
- [ ] **Step 2:** Run `node --test tests/assess.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. Order `fixes` with risk items first, then by question order. `percent = round(sum / max * 100)`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit with message `logic: readiness assessment with arrival branch and fix list`.

### Task 4: Assessment, signup carry-over, and pet profile screens

<!-- comet-task-ref:8d717842-72a8-4722-9064-add7abcd12c7 -->
<!-- comet-task-ref:320f4336-7199-4825-a51a-d6e93a4182d7 -->

**Files:**
- Create: `js/views/assess.js`, `js/views/pet-form.js`
- Modify: `js/db.js` (add `saveCommitment(petId, items)`, `saveEmergencyContact(c)`), `js/app.js` (routes `#/assess`, `#/assess/result`, `#/pet/new`)

**Interfaces:**
- Consumes: `questionsFor`, `scoreAssessment`, `pendingAssessment` (Task 3); `saveReadiness(answers, score)` (existing); `saveMood` (existing; used for the day-0 worry value).
- Produces: route `#/assess` is reachable without login. Its result page has `註冊以保存` and `建立檔案` buttons, and both are always enabled.

- [ ] **Step 1:** Write the failing test `tests/pet-form.test.js`. `validatePet({ name, species, adopted_on, commitments })` lives in `js/logic/pet.js`. It returns an error when any of the 3 commitment checkboxes is unchecked, and `null` when the form is complete.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement `validatePet` and both views. On `onAuthChange` to signed-in, if `pendingAssessment.load()` returns data, call `saveReadiness`, save worry as day 0, then `clear()`. The commitments are stored with `checked_at = now()`. The emergency contact needs a name and a phone number, and may be skipped.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. Walk both branches by hand in the browser.
- [ ] **Step 5:** Commit with message `views: assessment, signup carry-over, pet profile with commitments`.

### Task 5: Safety module

<!-- comet-task-ref:09d89ad5-ec0c-4be2-9a22-fb06e96f8c29 -->
<!-- comet-task-ref:36768afa-f1c7-4409-baaf-e510de7c22e1 -->
<!-- comet-task-ref:ee57fc29-a891-4878-b314-13fb20bff2e9 -->
<!-- comet-task-ref:efb7de38-a0d6-4ec5-a5d4-bad36a229345 -->

**Files:**
- Create: `js/logic/safety.js`, `tests/safety.test.js`
- Modify: `js/views/*` as needed so every advice screen calls `disclaimer()`

**Interfaces:**
- Produces:
  - `BANNED = ['診斷','確診','沒事','不用看醫生']`
  - `containsBanned(text) -> boolean`
  - `COST_NOTE = '實際費用依醫院而定'`

- [ ] **Step 1: Write failing tests.**
  - `containsBanned('應該沒事')` returns true.
  - `containsBanned('目前的狀況可以先觀察')` returns false.
  - `tests/copy.test.js` (from Task 1) stays green.
  - New check: every file in `js/views/` that renders a `ResultCard`, AI text, feeding advice, or observation also contains `disclaimer()`. Implement this as a static scan for the marker comment `// advice-screen`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement. Mark advice views with `// advice-screen`. The 就醫費用 category shows only `COST_GROUPS` ranges with `COST_SOURCES`, `COST_ASOF`, and `COST_NOTE`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit with message `safety: banned words, disclaimer coverage, cost note`.

*Screenshot evidence for 5.1 is taken in Task 12, during the Demo capture.*

### Task 6: Help screens (help home, follow-ups, result card, hospital, 撐不下去)

<!-- comet-task-ref:ef4d2b4c-efa1-47fd-9174-8d59c5eda2e4 -->
<!-- comet-task-ref:73a27601-a5e3-4d76-aa76-3712246a1f54 -->
<!-- comet-task-ref:7476bcc1-20d3-4e8e-841b-748e4e46302c -->
<!-- comet-task-ref:205ef59e-a13b-49b4-9c1e-18a28a23e1dc -->
<!-- comet-task-ref:7cfc10b7-4115-485a-8fe8-f83d798e41c8 -->

**Files:**
- Create: `js/logic/followup.js`, `js/views/help.js`, `js/views/result.js`, `js/views/struggle.js`, `tests/followup.test.js`, `tests/result.test.js`
- Modify: `js/content.js` (`STRUGGLES`: 行為, 花費, 沒時間, 房東或住處, 過敏, 家人反對, each with `resources: string[]`; the last step for all of them uses `REHOME_STEPS`)

**Interfaces:**
- Consumes: `triage`, `assessRecords` (rules.js); `levelFromTriage`, `mergeLevel`, `emergencyResult` (Task 2); `DISCLAIMER`; `aiTriage` (Task 7, optional; treat it as returning null until Task 7 lands).
- Produces:
  - `followupsFor(category, pet) -> { key, q, opts }[]` (length 2–3; never asks species or days home)
  - `buildCard({ ruleLevel, ai, reasons, todo, seeVetIf }) -> ResultCard`
  - `HOSPITAL_URL`

- [ ] **Step 1: Write failing tests.**
  - `followupsFor('吃飯', pet)` returns 2–3 items, and none of them has key `species` or `adopted`.
  - `buildCard` with `ruleLevel` green gives title `目前的狀況可以先觀察` and a non-empty `seeVetIf`.
  - With `ai` null, `aiNote === '本次僅依規則判斷'`.
  - `HOSPITAL_URL` is the URL listed in Global Constraints.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement the logic and views. The microphone is shown only when `window.SpeechRecognition || window.webkitSpeechRecognition` exists. The result card exits depend on the level: green shows the conditions plus the hospital link; yellow shows `打給醫院` and `跟醫生說的重點`; red shows the 24-hour hospital button with `target="_blank"`. The card also has the buttons `加入今天的紀錄` and `跟 AI 繼續聊`, with `disclaimer()` on the same screen. 之前的建議 lists the last 5 `checks`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. Click through every 撐不下去 option by hand.
- [ ] **Step 5:** Commit with message `views: help home, follow-ups, result card, struggle flow`.

### Task 7: AI layer (Edge Function, client, chat)

<!-- comet-task-ref:17c75c39-1852-462a-939b-e72ba26140ec -->
<!-- comet-task-ref:8e664713-e25e-4f21-8063-d58b2cb0832d -->
<!-- comet-task-ref:2b2436a6-34dc-4e43-9fab-7e50f996b96e -->
<!-- comet-task-ref:e844ae00-1288-4b25-a5c4-a2731f20e6ef -->

**Files:**
- Create: `supabase/functions/triage-ai/index.ts`, `supabase/functions/_shared/ai.ts`, `js/logic/ai-client.js`, `js/views/chat.js`, `tests/ai-client.test.js`, `tests/no-key.test.js`
- Modify: `config.js` (add `AI_ENDPOINT = ''`; empty means rules-only)

**Interfaces:**
- Consumes: `containsBanned` (Task 5); `mergeLevel` (Task 2).
- Produces:
  - `parseAiResult(raw: unknown) -> { level, reasons, todo, seeVetIf } | null`
  - `aiTriage(payload, { fetchImpl, endpoint, token, timeoutMs=8000 }) -> Promise<AiResult|null>`
  - `aiChat(messages, opts) -> Promise<{ text } | { refused: true } | null>`
  - The Edge Function accepts `{ mode: 'triage'|'chat', ... }` and responds with `{ result } | { rulesOnly: true, reason: 'quota'|'timeout'|'banned'|'error' }`.

- [ ] **Step 1: Write failing tests.**
  - `parseAiResult` returns null for: a non-object, `level: 'orange'`, a missing `reasons`, a JSON string with prose around it, and `reasons` that contain `沒事`.
  - It returns the normalized object for a valid input.
  - `aiTriage` returns null when `endpoint` is `''`, when `fetchImpl` rejects, when the response is `{ rulesOnly: true }`, and when the 8 s timeout elapses (fake fetch that never resolves, `timeoutMs: 10`).
  - `tests/no-key.test.js` asserts that no file under `js/`, `config.js` or `index.html` matches `/sk-ant-/` or `ANTHROPIC_API_KEY`.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement the client. Implement the Edge Function in Deno:
  - Verify the JWT with `supabase.auth.getUser`.
  - Count today's `ai_usage` rows. If there are 20 or more, return `rulesOnly: 'quota'`.
  - Insert a usage row.
  - Call `https://api.anthropic.com/v1/messages` with model `claude-haiku-4-5`, a system prompt that requires JSON only, care topics only, Traditional Chinese, no cost estimates, and no banned words.
  - Wrap the call in an `AbortController` with an 8 s limit.
  - Run the banned-word filter.
  - In chat mode, give a fixed polite refusal for off-topic questions; this is decided by the model and returned as `refused`.
  - Wire the result into `result.js`. Chat is reachable only from a result card.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. Run `deno check supabase/functions/triage-ai/index.ts` if Deno is available; otherwise note it as unchecked.
- [ ] **Step 5:** Commit with message `ai: edge function, pluggable client, chat`.

*User-only follow-up: deploy the function, set `ANTHROPIC_API_KEY`, set `AI_ENDPOINT`, then do the curl check for the 21st call and the wrong-key check.*

### Task 8: Companion journey, daily tasks, points, graduation

<!-- comet-task-ref:d3b5efe6-104a-4dbf-a1b1-c5360b192966 -->
<!-- comet-task-ref:3c6b0004-b430-44ec-a75f-e0e3ed27e10e -->
<!-- comet-task-ref:0cd56115-ce84-4260-ab3b-2897ac164776 -->
<!-- comet-task-ref:f37b95c9-69fb-4662-ac53-8e76faebf88b -->

**Files:**
- Create: `js/logic/journey.js`, `js/views/home.js` (replaces the stub), `js/views/graduation.js`, `tests/journey.test.js`
- Modify: `js/content.js` (`DAILY_TASKS = { cat: string[30][], dog: string[30][] }`, 1–3 tasks per day, marked as a draft for the user to edit), `js/db.js` (`markTaskDone(petId, day, idx)`, `listTasksDone(petId)`, `addPoints(n, reason)`, `pointsBalance()`)

**Interfaces:**
- Produces:
  - `journeyDay(adoptedOn: string|null, today: string) -> { day: number, graduated: boolean, label: string }` (label is `DAY N/30` or `日常模式`)
  - `tasksFor(species, day) -> string[]`
  - `POINTS_PER_TASK = 10`

- [ ] **Step 1: Write failing tests.**
  - Adopted 5 days ago → `{ day: 6, label: 'DAY 6/30', graduated: false }`.
  - Adopted today → day 1.
  - A future date → day 1.
  - `null` → day 1.
  - Adopted 30 days ago → day 31, `graduated: true`, label `日常模式`.
  - `tasksFor('cat', 1)` is non-empty, and every day from 1 to 30 has tasks for both species.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. Checking a task inserts into `daily_tasks_done` and `points_ledger` (+10). It is idempotent per (pet, day, idx). Graduation is shown on day 31 or later. It contains a record summary, the change in worry score (day 0 vs latest), and a certificate. After it is dismissed, the home page shows daily mode, and help stays in the nav.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit with message `journey: day counter, 30-day tasks, points, graduation`.

### Task 9: Records and review

<!-- comet-task-ref:8fde5c30-35e1-4f1d-8570-ffeb27797d95 -->
<!-- comet-task-ref:e085d368-7e52-4a5d-979b-02006e26405e -->
<!-- comet-task-ref:0af55b77-aaa7-47d1-902c-a50ee405d02d -->
<!-- comet-task-ref:cfe2f6d5-d24c-4430-a011-d851c9bd0672 -->

**Files:**
- Create: `js/logic/observe.js`, `js/views/record.js`, `js/views/review.js`, `tests/observe.test.js`

**Interfaces:**
- Consumes: `baseline` (rules.js); `saveLog`, `listLogs`, `saveCheck` (db.js); `ResultCard` (Task 2).
- Produces:
  - `observations(logs, today) -> { text: string, field: string }[]`, a rule-based "AI observation". It uses the AI only if `AI_ENDPOINT` is set, and never lowers anything.
  - `weightSeries(logs) -> { date, kg }[]`
  - `levelAmount(field, 'low'|'mid'|'high', baselineValue) -> number`
  - `appendCheckToLog(card, today)`

- [ ] **Step 1: Write failing tests.**
  - With 5 days of water at about 100 ml, then 2 days at 40 ml, `observations` returns an item with `field: 'water_ml'` whose text contains `喝水`.
  - Fewer than 3 baseline days → `[]`.
  - Logs with `null` values do not throw.
  - `weightSeries` keeps date order and skips nulls, tested on 8 days of data.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. The record page has low/mid/high buttons plus an optional detailed number. The review page shows the weight curve as an inline SVG polyline, today's summary, treatment progress (`reminders` of kind `medicine`), an album (photo URLs in `daily_logs.photos` if the column exists; otherwise this is hidden), and observations with `disclaimer()`. `加入今天的紀錄` on the result card appends the card summary to today's log note and links the check id.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit with message `records: record page, review curve, observations, add-from-card`.

### Task 10: Reminders and push

<!-- comet-task-ref:fe4d99d7-1d2c-494d-bb6d-36f47421468e -->
<!-- comet-task-ref:6e3d1861-1962-4fcc-ab9d-30a38240a429 -->
<!-- comet-task-ref:da8e3ba3-3329-4484-8dcb-f7b055e290e3 -->

**Files:**
- Create: `js/views/reminders.js`, `js/logic/install.js`, `js/push.js`, `supabase/functions/send-push/index.ts`, `supabase/005_push_cron.sql`, `tests/install.test.js`
- Modify: `sw.js` (`push` and `notificationclick` handlers), `config.js` (`VAPID_PUBLIC_KEY = ''`)

**Interfaces:**
- Consumes: `listReminders`, `saveReminder`, `dueToday` (existing).
- Produces:
  - `needsInstallGuide({ ua, standalone }) -> boolean` (true only for iOS when not standalone)
  - `subscribePush() -> Promise<boolean>` (false when `VAPID_PUBLIC_KEY` is empty or permission is denied)

- [ ] **Step 1: Write failing tests.**
  - An iPhone UA that is not standalone → true.
  - An iPhone UA that is standalone → false.
  - An Android UA → false.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - The 4 reminder kinds: 餵食, 鏟砂或散步 (by species), 疫苗與心絲蟲, 吃藥. These save to `reminders`.
  - When permission is denied or push is not configured, due reminders still show in the home tasks.
  - The cron SQL calls `send-push` every 5 minutes.
  - `send-push` reads due reminders and `push_subscriptions` and sends using the VAPID secrets.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit with message `reminders: settings page, web push, install guide`.

*User-only follow-up: generate the VAPID keys, deploy the function, run the cron SQL, and receive a notification once on Android and once on an iPhone that has been added to the home screen.*

### Task 11: Wellbeing surveys, privacy, shop

<!-- comet-task-ref:de8a3b46-9162-4988-ac5c-3dae37cf27f2 -->
<!-- comet-task-ref:df557675-4119-47fd-af71-e7633b99c7ff -->
<!-- comet-task-ref:2882b000-5dfa-49e8-962f-82e64ba051c4 -->

**Files:**
- Create: `js/logic/wellbeing.js`, `js/views/survey.js`, `js/views/shop.js` (replaces the stub), `tests/wellbeing.test.js`, `tests/rls.test.js`

**Interfaces:**
- Consumes: `journeyDay` (Task 8); `pointsBalance`, `addPoints` (Task 8); `donate_points`, `mood_stats` (Task 1 SQL).
- Produces:
  - `surveyDue(day, consented, doneDays) -> 7|14|21|30|null`
  - `canSpend(balance, n) -> boolean`

- [ ] **Step 1: Write failing tests.**
  - `surveyDue(7, true, [])` → 7.
  - `surveyDue(7, false, [])` → null.
  - `surveyDue(8, true, [7])` → null.
  - `surveyDue(31, true, [7,14,21])` → 30.
  - `canSpend(5, 10)` → false.
  - `tests/rls.test.js` statically asserts that `004` defines `mood_checkins`/`consents` policies using `auth.uid() = user_id`, and that `mood_stats` returns no `user_id` column.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - The consent screen comes before the first survey. If the user declines, no survey is shown, ever, until they change it in 個人設定.
  - The survey asks the worry score (1–5), 想放棄 (yes/no), and 知道下一步 (yes/no). The graduation survey is the same.
  - The shop shows a shared progress bar labelled `捐給收容所（示意）`. Donating points calls `donate_points(n)`.
  - Cosmetic redemption deducts points. There are no brand names.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit with message `wellbeing: consent, surveys, private scores; shop with donation demo`.

*User-only follow-up: the second-account RLS check against the live database (8.5).*

### Task 12: Release, demo capture, deck, upload (user-led)

<!-- comet-task-ref:164663eb-6b03-4d33-bde0-6a610a214da4 -->
<!-- comet-task-ref:6b5b4cce-a5c7-4332-9e29-584bc81adfea -->
<!-- comet-task-ref:458b4447-532e-467c-b4de-778cb49f8d11 -->
<!-- comet-task-ref:3609430b-806d-4fcc-9b13-b1c282ab292f -->
<!-- comet-task-ref:877a449b-60e6-401b-8a8c-733fb5aebf13 -->
<!-- comet-task-ref:314cff8c-9acf-4aaf-a157-61665bbd6480 -->
<!-- comet-task-ref:dae2e3cb-cfca-4cc7-9407-8088a548778e -->

These tasks depend on things only the user or the friend has: the new Figma, the phone, the Supabase dashboard, the Canva account, the team name, and the competition login. The agent's part:
- 9.1: once the Figma link arrives, follow it exactly in `tokens.css` and the components, and list the deviations.
- 9.2: bump the `sw.js` `VERSION`.
- Prepare the screenshot list for 9.3.
- 10.1: once screenshots exist, edit the Canva Demo page.
- 10.2: compile the 12 monthly reports with sources.

Each item stays unchecked until the user confirms the real-world result (deployed, received, uploaded).

---

## Hand-off checklist for the user (do on the laptop)
1. Supabase SQL Editor: run `004_competition_v2.sql`, then `005_push_cron.sql`.
2. `supabase functions deploy triage-ai send-push`. Set the secrets `ANTHROPIC_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`.
3. Fill in `AI_ENDPOINT` and `VAPID_PUBLIC_KEY` in `config.js`, then push to `main`.
