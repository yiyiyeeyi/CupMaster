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

## 沒做的（Codex 填）

## 結果（Codex 填）
