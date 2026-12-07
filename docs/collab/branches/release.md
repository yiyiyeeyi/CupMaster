# chore/release —— Codex #1（可立即開工）

目標：讓 yiyi 可以在手機上打開預覽網址做 4:6 實測，之後每條分支都有預覽可驗收。

## 工單
- [ ] 從 `feature/camera-brew-runtime` 開 `chore/release`（獨立 worktree）。
- [ ] brews／suggested_plans 主鍵改成 `(user_id, id)`：新增 Neon migration 檔與測試，**只寫檔、不套用到遠端**。
- [ ] Vercel 設定準備：列出需要的環境變數名稱（Neon、Better Auth；**不要把值貼進 repo 或聊天**），確認 `next build` 在 production 模式通過。
- [ ] PWA「加到主畫面」提示：iOS Safari 未安裝時，在 Me 或首次完成一杯後顯示一次，可關閉、不再打擾（原因：iOS 7 天沒開會清掉瀏覽器資料）。文案先用「加到主畫面，紀錄才不會被 Safari 清掉」，Claude 之後可改。
- [ ] 390×844 全流程截圖（4:6 有鏡頭／無鏡頭各一輪：選食譜 → 快速準備 → 沖煮 → 完成 → 評分），放 `docs/collab/qa-2026-11/release/`。這是 wk1 欠的項目。
- [ ] 寫一份「合併到 main 與部署」步驟清單在本檔最下面，**停在這裡**，等 yiyi 說好。

## 不要做
- 不合 main、不 push 到 main、不在 Vercel 建 production 部署、不套用 migration 到 Neon。
