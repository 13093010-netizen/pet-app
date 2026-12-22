# Spec Delta

## Purpose

以大型語言模型理解飼主的自然描述、串連多天紀錄，作為固定規則之上「只會更謹慎」的判斷層，並提供範圍受限的照護聊天與回顧頁的 AI 觀察。

## ADDED Requirements

### Requirement: AI 只能把燈號往上調
AI 的評估 SHALL 只作為提高燈號的依據；系統 MUST NOT 因 AI 的結果把規則得到的燈號降低。

#### Scenario: AI 認為沒事
- **WHEN** 規則為紅燈而 AI 認為綠燈
- **THEN** 結果仍為紅燈

### Requirement: AI 服務無法使用時退回規則
AI 服務逾時、出錯或超過用量上限時，系統 SHALL 只使用規則結果，並至少給黃燈（若規則查不到），且不顯示錯誤代碼給使用者。

#### Scenario: AI 逾時
- **WHEN** AI 服務在時限內沒有回應
- **THEN** 系統顯示規則結果卡，並註明這次只用規則判斷

### Requirement: 聊天室範圍
AI 聊天室 SHALL 只在結果卡之後出現，只回答與這隻寵物照護相關的問題；與照護無關的問題 MUST 婉拒。

#### Scenario: 無關問題
- **WHEN** 使用者在聊天室詢問與寵物無關的事
- **THEN** AI 婉拒並引導回寵物照護

### Requirement: 每日用量上限
每個帳號每天 SHALL 最多使用 AI 20 次（判斷與聊天合計）；超過時只顯示規則結果。

#### Scenario: 第 21 次
- **WHEN** 使用者當天第 21 次觸發 AI
- **THEN** 系統不呼叫 AI，並告知今天的 AI 次數已用完

### Requirement: 回顧頁 AI 觀察
回顧頁 SHALL 依最近的紀錄顯示 AI 觀察（例如「這兩天喝水比平常少」），觀察只描述變化與建議，不作診斷。

#### Scenario: 喝水減少
- **WHEN** 最近兩天的飲水紀錄明顯低於平常
- **THEN** 回顧頁顯示喝水減少的觀察與建議

### Requirement: 金鑰不進入網頁
AI 服務的 API 金鑰 MUST 只存在伺服器端，網頁程式與回應中 MUST NOT 出現金鑰。

#### Scenario: 檢查網頁原始碼
- **WHEN** 任何人檢視 app 的前端程式
- **THEN** 找不到 AI 服務的 API 金鑰
