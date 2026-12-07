# feat/live-brew-v2 —— Codex #3（設計已交，等 yiyi 看過即可開工）

設計：`design/live-brew-v2/live-brew-v2.html`（用瀏覽器打開，左邊手機可播放；Claude 線上版 https://claude.ai/artifact/EiBHd1W4iKLUqp37kXSaeW）。
規格以設計檔右側「這版改了什麼／文字層／資料需求／做之前要知道」和底部「動效表」為準。

## 工單
- [ ] `BrewStage` 需要 `startSeconds`、`pourSeconds`。**不要改 types.ts**（主人是 feat/grind-schema）：先在 live brew 端由現有 `targetDurationSeconds` 推算；真的需要新欄位就寫在下面「需要主人分支改」，等 grind-schema 合回再補。
- [ ] 新增一行 13px stageline：注水「這段 +Ng」「注完 m:ss」；等待「下一段注水至 Ng」「+Ng」；等濾乾「已過 m:ss」「通常 20–40 秒」。
- [ ] 等待時大字改成下一段倒數；最後 3 秒變 `--live-warm`、每秒 pulse、`navigator.vibrate(10)`（有支援才叫）、語音「3 秒後注水至 N 克」（語音開關開著才說）。
- [ ] 注水點：沿用 `pour-path-guide`，速度改成「整條路線 = pourSeconds」；已走過路線變實線＋0.6 秒拖尾；等待時路線淡（.18）；預備 3 秒亮點停在起點、外圈收縮。
- [ ] 鏡頭框：四角框 292→272px，對準（第一版＝按「開始沖煮」）後變暖色，計時 1 秒後透明度 .35。開始前狀態底部主鈕是「開始沖煮」。
- [ ] 時間軸照秒數比例，段內注水區較亮，暖色 1px 播放頭連續移動。
- [ ] 克數換段滾動 600ms easeOutCubic；文字換段淡入上移 6px 350ms。
- [ ] 完成狀態：大字總時間、「300g · 1:15」「配方 3:30」，主鈕「看這一杯 →」。
- [ ] reduced motion 照動效表最右欄。
- [ ] 截圖：設計檔 9 個狀態各一張 390×844，放 `docs/collab/qa-2026-11/live-brew-v2/`。

## 只有這條能改
`guided-brew-v1.tsx`、`live-brew-*`、`pour-path-*`、`guided-brew-copy*`。`brew-sheet-copy.ts` 只加 live brew 用的字串。

## 需要主人分支改
（有需要再寫）
