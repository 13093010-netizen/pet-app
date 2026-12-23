# UI v2 (friend's Figma export, 2026-12-22) — implementation reference

Frames are 402px wide PNGs in this folder. **Follow them exactly** (layout, colours, buttons, copy). Any deviation must be listed in the task report. Exceptions decided by the user on 2026-12-22 are under "User decisions".

## Tokens (sampled from the frames → css/tokens.css)
| token | hex | where |
|---|---|---|
| --cream | #FFF6E7 | page background |
| --pink-100 | #FAD0D1 | soft cards, task cards, blobs, login header |
| --pink-400 | #F1969F | primary buttons, bottom nav bar, mic circle |
| --olive-300 | #B6BB79 | 今天的任務 panel, 常見問題 tiles, deco circles |
| --olive-600 | #929336 | progress bar fill |
| --orange | #FBAF58 | cat avatar |
| --cyan | #89D4E4 | 回顧 record buttons |
| --ink | #1F1F1F | text (near black) |
| --white | #FFFFFF | option pills, inputs |
Font: Noto Sans TC (weights 400/500/700/900). Pills/buttons are full-radius; cards ~16px radius.

## Screens → routes
| frame | route | notes |
|---|---|---|
| Logo起始頁 | splash on first load (~1.2s) | Logo "FurEver" + 副標「毛孩安心指南」(user decision) |
| 開始畫面 | `#/start` | 「你和{name}的相遇 從今天開始」+ date; chip「建立終養計畫」; 開始 |
| 登入頁 | `#/auth` | 登入 / 註冊 buttons |
| 登入頁-登入 | `#/auth/login` | Email, Password, Remember me, Forget password, Continue; social icons |
| 登入頁-登入-1 | `#/auth/signup` | Email, Password, Repeat password, Continue; social icons |
| 評估測驗1–8 | `#/assess/1..8` | progress n/8, title + helper, option pills, 先跳過, 下一題 / 看評估建議 |
| 評估建議 | `#/assess/result` | ring % , 「你已經準備好 N%」, 「再做這 N 件事就更安心」, fix pills, 建立我的終養計畫 |
| 建立檔案 | `#/pet/new` | photo circle, 寵物名稱, 貓/狗, 年齡, 體重, commitment checkbox, 迎接他 |
| 主業 | `#/home` | avatar, 「{name}和相遇的 DAY n/30」, stars points, week tag, DAY dial, 小便/食量/飲水 quick buttons, 今天的任務 with +10/+20 |
| 求助 | `#/help` | 「有什麼想問的？」, mic, 常見問題 2×2 (吃飯/生病/行為/就醫費用), 之前的建議 |
| 回顧 | `#/review` | weight chart 近8天, stat tiles, 療程 card, AI 觀察 line, 飲水/飲食/小便紀錄 (cyan), 相簿, photo card |
| 紀錄 | `#/record/:field` (sheet) | 今日量紀錄: 少/中/高, 詳細數量 + 單位, 紀錄 |
| 個人設定 | `#/settings` | level card, 檔案與紀錄, 緊急照顧人, 我的資料與隱私, 看看第 30 天（示意）, 刪除帳號, 新增帳號, 登出 |
| 商店 | `#/shop` | search, banner carousel, 本週活動 card, two point items, 大頭貼/大頭框/主題 shelves |
Bottom nav order (icons): 主頁 · 商店 · 求助 (centre, ! in circle) · 回顧 · 個人設定.

## Assessment copy (exact; order from the frames)
1 你想養的是？ / 不同動物需要的空間、時間和花費不一樣，建議會依此調整。 / 貓・狗・還沒決定
2 平日你大約幾點回到家？ / 狗每天需要散步和陪伴，貓也需要互動。回家時間會影響適合的年齡和個性。 / 傍晚 6 點前・6～9 點之間・通常 9 點以後
3 你現在住的地方是？ / 「房東不讓養」是很常見的送走原因，事先確認可以避免以後兩難。 / 自己或家人的房子・租屋，房東已同意・租屋，還沒問房東・學生或員工宿舍
4 每月能花多少在牠身上？ / 我們只問範圍，不問你的收入。食物、砂或尿布、疫苗和健檢，每個月都有固定花費。 / 1,500 元以下・1,500～3,000 元・3,000 元以上
5 一起住的家人或室友都同意嗎？ / 家人反對是常見的退養原因，最好在迎接前就取得共識。 / 都同意，也會一起照顧・有人還沒問過・有人反對・我一個人住
6 家裡有人對貓狗過敏嗎？ / 過敏是「養了才發現」的常見狀況，可以先去醫院檢測。 / 沒有・不確定・有人會過敏
7 你不在家時，誰能幫忙照顧牠？ / 每位飼主都會有分身乏術的時候，先想好人選，牠就不會沒人照顧。 / 已經有人選・還沒想過
8 未來兩年可能搬家、換工作、生小孩或感情變化嗎？ / 生活變動是最常見的困難時刻。先知道，我們就能提早幫你準備。 / 應該不會・有可能・確定會

## User decisions (2026-12-22 23:30)
- Name: Logo "FurEver" with subtitle 「毛孩安心指南」.
- 商店 banner: NO Royal Canin / competition poster. Replace with our own banner of the same size: 「一起捐飼料給收容所」 illustration-free card in UI colours, labelled 示意. No brand names anywhere.
- Text fixes: Q8 adds 「或感情變化」 (exact text above); result button reads 「看評估建議」 (not AI).
- Missing screens are drawn by us in the same style (pills, cream, pink/olive), each listed in reports:
  - 到家日期 field on 建立檔案 (date input, under 體重)
  - (Removed 2026-12-23) The 「牠已經到家了嗎？」 branch question. Flow is now splash → 登入頁; after login a user without a pet takes 評估測驗1–8, a user with a pet goes to `#/home`.
  - Worry question after Q8: 「你現在對養牠有多擔心？」 1–5 pills (1 不擔心 … 5 非常擔心)
  - 求助: red emergency pill above 常見問題 「緊急狀況」 (抽搐/呼吸困難/誤食/貓咪不尿尿/持續嘔吐) and a text link 「我有點撐不下去了」 under 之前的建議
  - Result card (green/yellow/red), AI chat, reminder settings, consent + survey, graduation
  - Article 35 disclaimer block on every advice screen (small grey text box at the bottom of content, above nav)

## UI update 2026-12-23 (friend's new export)
Frames in this folder were replaced with the new export; new frames: 求助・聆聽中, 求助・語音結果, 評估測驗N-M (selected states). The Royal Canin poster in 商店.png is covered in this copy (no brands in the repo or app).

What changed in the app to match:
- 主業: points are a pink ribbon with a heart, flush to the right edge; 今天的任務 header strip is pink.
- 回顧: weight card pale pink (--pink-50); numbers/療程/觀察 sit in a calendar card (olive top, two dots); 飲水/飲食/小便紀錄 are pink-100 (was cyan); 相簿 is a book with a dark-olive spine; the first-day card shows the photo full-bleed with the text on top.
- 登入頁: cat and dog photo circles (cropped from the frame into img/), bowl/paw/bone moved.
- 登入頁-登入: cream background, FurEver wordmark, centred 登入. 註冊: centred 註冊, new back-button spot.
- 評估建議: olive scalloped header with a house that fills pink to the percentage.
- 開始畫面: back button instead of the 建立終養計畫 chip; 開始 sits under the date.
- 商店: 商店 title on the white sheet; 大頭貼 is a cream card with an olive corner tab and 查看更多; 大頭框/主題 have small centred labels; sticker set is now fish/bone/dog/cat.
- 求助: 行為 tile has a ? bubble; new listening panel and 語音結果 page.
- 個人設定 / 回顧 / 求助: no points badge.

Deviations (kept on purpose):
- 商店 still shows the points ribbon (top right) so you can see your balance before redeeming; the frame dropped it.
- 商店 banner stays our own 捐飼料 card (no brand).
- 回顧 stat card keeps the larger text the user asked for on 2026-12-23 instead of the frame's small text.
- 語音結果 shows the light (綠燈/黃燈) above the advice and adds 「看完整建議卡」 and the disclaimer; red results skip this page and open the red card directly.
- 求助 keeps the 緊急狀況 pill, 用打字的 link and 我有點撐不下去了 link (earlier user decisions).
- The status bar (9:41) in the frames is the phone's own; not drawn.

## Prototype flows checked (Figma proto, 2026-12-23)
- Logo起始頁 click → 登入頁: tapping the splash now skips the wait.
- 主業 小便/食量/飲水 → OPEN_OVERLAY 紀錄 (home stays behind, no grey); 紀錄 → back to 主業.
- 商店 banner drag → next poster: now 3 swipeable cards of our own (no brand) with dots. Search box → phone keyboard (native).
- 求助 mic → 聆聽中; 說完了 → 語音結果; 取消 / 回到求助 → 求助; 再說一次 → 聆聽中.
- Deviation: 開始畫面 back goes to 主頁 (the prototype goes to 登入頁, but the user is already signed in there).
