# feat/cup-review —— Codex #4（設計已交）

設計：`design/cup-review/cup-review.html`（Claude 線上版 https://claude.ai/artifact/R9HnyK2ob3qSs68aCuGipe）。05 剛沖完／08 已評分是同一頁兩種狀態，版型沿用 v17。

## 工單
- [ ] 轉場：Live Brew 完成 →「看這一杯」。總時間大字縮小飛進參數格「總時間」，深色淡出，內容分三組依序浮上（450／550／650ms 起，各 600ms）。有 View Transitions API 才用，否則 CSS 淡入；reduced motion 直接換頁。
- [ ] 照片：有開鏡頭就用最後一幀當這杯照片（放頂部 150px）；沒開鏡頭不放照片區。
- [ ] 一鍵給星：豆子列下方「這杯幾顆星」5 顆 28px 星。點了就寫 `FlavorFeedback`（只有 stars），豆子列狀態改「已存 · N 顆星」，底部按鈕改「存起來｜細一點評分 →」。細評（06）更新同一筆，不另開。
- [ ] 每一段節奏圖（SVG）：上軸虛線刻度＝配方開始時間，下軸實線刻度＝實際開始時間，斜線相連；差 >1 秒用 `--accent` 並標 +Ns。下面保留文字列（晚 N 秒／早 N 秒）。
- [ ] 08 已評分：加喝起來標籤（底線、500）、筆記（中文襯線 14px）、AI 分析一行入口（做過就顯示結論第一句，沒做過顯示「✦ 讓 AI 看看這杯」）。
- [ ] 截圖：四個狀態 390×844，放 `docs/collab/qa-2026-11/cup-review/`。

## 只改
`brew-detail.tsx`、`cup-detail.css`、`app/brew/[id]/complete/*`、`app/journal/[id]/*`、`flavor-feedback-form` 入口。動到 Live Brew 完成鈕的地方寫進下面，交給 feat/live-brew-v2。

## 需要主人分支改
- feat/live-brew-v2：完成狀態主鈕「看這一杯 →」要觸發轉場（傳總時間給下一頁）。
