# feat/grind-schema 收尾 —— Codex（2026-12-07，yiyi 同意）

worktree：`D:\Projects\CupMaster-grind-schema`（分支 `feat/grind-schema`）。裡面已有約 41 個檔的改動還沒存檔，對應 `grind-schema.md` 的工單。

## 這次只做「整理＋存檔」，不加新工程

yiyi 原話重點：可以整理研磨刻度資料夾裡還沒存檔的東西，**但不要增加有的沒的新工程**。

## 工單
- [ ] 先 `git rebase feature/camera-brew-runtime`（整合分支多了一個 Google 登入 commit `b606400`，不碰同樣的檔）。
- [ ] 逐條對照 `grind-schema.md` 的工單，把**已經寫好的**改動補齊到能跑：lint、typecheck、test、build 全過。
- [ ] 工單裡還沒做的項目：**不要現在補**，寫在本檔最下面「沒做的」清單，交給 Claude 決定。
- [ ] `scripts/vision/freeze-datasets.mjs` 的改動不屬於這條，**不要存檔**，還原前先在本檔寫一行它改了什麼。
- [ ] `docs/collab/branches/` 這個資料夾在整合分支已有，不要在這裡另存一份。
- [ ] 分成合理的幾個 commit 存在 `feat/grind-schema`，push 到 origin 的同名分支。
- [ ] 在本檔寫「可以 review」與 commit 清單，通知 Claude。

## 不要做
- 不改畫面元件、不新增功能、不重構無關的檔案。
- 不套用 `db/migrations/0002`、`0003` 到 Neon（只寫檔）。
- 不合回 `feature/camera-brew-runtime`、不碰 main。合回由 Claude review 後、yiyi 說好再做。

## 沒做的

- Claude 後續決定何時將 09 編輯紀錄改成直接讀寫結構化研磨、停止舊表單的自由文字寫入，以及何時接上 18 沖煮習慣設定頁。本輪沿用既有表單相容行為。
- 既有 Quick Prepare 接線只套用目前已完成的預設邏輯。實際操作各種鎖定、切換配方與偏好組合，以及 390×844 截圖仍待 UI 驗收。
- 豆袋照片程式與測試屬另一張工單。本輪保留原檔備份，待 Claude 決定何時由分支主人整合。工作區原有未追蹤工單也已一併備份，使用整合分支版本。

## 結果

可以 review。已 rebase 到整合分支 `fefca0a`，包含 Google 登入。以現有改動整理結構化研磨、本機舊資料相容、沖煮習慣、Quick Prepare 接線，以及雲端 mapper／搬移 preflight。

- `cc22591` — 既有雲端表的複合主鍵 SQL。
- `2776fb5` — 結構化研磨、沖煮習慣與測試。
- lint、typecheck、production build 通過。完整測試 1,067 通過、1 跳過。
- `scripts/vision/freeze-datasets.mjs` 原工作區差異只涉及換行，無 Git 內容差異。Vitest 在 Windows 的 CRLF 版本無法解析該檔，已備份，工作區使用 LF 後兩個測試通過，無 vision 檔案進提交。
- `0002`、`0003` 保留 SQL 檔，等待 Claude 審查及 yiyi 決定。Neon 整合測試為跳過的 1 項。
