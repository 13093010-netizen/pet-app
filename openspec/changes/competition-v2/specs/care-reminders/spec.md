# Spec Delta

## Purpose

依飼主設定的時間推播照護提醒（餵食、鏟砂或散步、疫苗與心絲蟲、吃藥），回應三位受訪飼主共同提出的「太忙會忘記」需求。

## ADDED Requirements

### Requirement: 提醒類型
系統 SHALL 支援餵食、鏟砂（貓）或散步（狗）、疫苗與心絲蟲、吃藥四類提醒，每類可設定時間與重複週期。

#### Scenario: 設定餵食提醒
- **WHEN** 使用者設定每天 8:00 與 19:00 餵食提醒
- **THEN** 系統在這兩個時間各推播一次

### Requirement: 推播通知
提醒到時 SHALL 以推播通知送到使用者的手機；使用者未允許通知時，提醒仍 MUST 出現在主頁「今天的任務」。

#### Scenario: 未允許通知
- **WHEN** 使用者拒絕通知權限
- **THEN** 提醒只顯示在主頁任務中，不推播

### Requirement: iPhone 安裝引導
在 iPhone 上，系統 SHALL 於第一次打開時說明需要先「加入主畫面」才能收到通知。

#### Scenario: iPhone 首次開啟
- **WHEN** 使用者第一次在 iPhone 的 Safari 打開 app
- **THEN** 系統顯示加入主畫面的步驟說明
