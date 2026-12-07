# chore/deploy-cloudflare —— Codex（2026-12-07，yiyi 同意由 Codex 部署）

取代 `release.md` 裡的 Vercel 部分：yiyi 決定**用 Cloudflare，不用 Vercel**。

## 決定好的架構
- 網站：Cloudflare Workers，用 `@opennextjs/cloudflare`（OpenNext）部署現有的 Next.js 16 App。不要改用 vinext。
- 資料庫：**繼續用 Neon**（Postgres）。Workers 透過 **Hyperdrive** 連 Neon；程式仍用 `pg`（需 `nodejs_compat`）。不換 D1。
- 照片／影片：**R2**。這次只建 bucket 和綁定，程式還不用它。

## 工單
- [ ] 從 `feature/camera-brew-runtime` 開 `chore/deploy-cloudflare`（獨立 worktree）。
- [ ] 加 OpenNext 設定（`open-next.config.ts`、`wrangler.jsonc`、npm scripts `preview`／`deploy`）。查 OpenNext 官方文件確認 Next.js 16.2 的支援與限制（例如 Node.js middleware 不支援），把查到的限制寫在本檔。
- [ ] 讓伺服器端拿 DB 連線的地方在 Workers 上走 Hyperdrive（本機開發仍用 `DATABASE_URL`），改動越小越好。
- [ ] Better Auth：`BETTER_AUTH_URL` 用部署後的網址；Google 登入的 redirect 是 `<BETTER_AUTH_URL>/api/auth/callback/google`，把要在 Google Cloud 加的網址列在本檔給 yiyi。
- [ ] 秘密值一律用 `wrangler secret put`，**不寫進 repo、不貼進聊天或文件**。本檔只列變數名稱。
- [ ] 需要 yiyi 自己登入 Cloudflare（`wrangler login`）或在後台操作的步驟，寫清楚讓她做，不要代填帳密。
- [ ] 部署到 `*.workers.dev` 網址。手機打開走一輪：開首頁 → 沖一杯（不開鏡頭）→ 保存 → 日誌看得到；再測登入（Email）。截圖放 `docs/collab/qa-2026-12/deploy/`。
- [ ] lint、typecheck、test、build 全過；commit 到 `chore/deploy-cloudflare`、push，在本檔寫結果與網址，通知 Claude review。

## 不要做
- 不改畫面、不加功能、不重構（yiyi：不要增加有的沒的新工程）。
- 不套用任何 migration 到 Neon；如果部署需要新的資料表，停下來寫在本檔問 yiyi。
- 不合 main、不買網域、不開付費方案；需要付費才能做的步驟，停下來寫在本檔。
- `next.config.ts` 的 `allowedDevOrigins` 不進 repo。

## 結果（Codex 填）
