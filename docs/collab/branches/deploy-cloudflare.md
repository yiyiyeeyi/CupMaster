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

## 結果

### 相容性與部署前置

- yiyi 同意將 Next.js 升至 `16.5.1`，OpenNext 升至 `1.20.20`。該 OpenNext 版本接受 Next.js `>=16.4.5`。同步更新 `eslint-config-next` 至 `16.5.1`。App Router 和 Route Handlers 受支援。Node.js Middleware（`proxy.ts`）仍是實驗功能，CupMaster 沒有依賴它。[OpenNext 官方支援表](https://opennext.js.org/cloudflare)
- 在部署 worktree 執行 `npx wrangler login`，由 yiyi 在瀏覽器同意授權。到 Cloudflare 的 Workers & Pages 確認預定使用的 `workers.dev` 子網域及方案。
- 在 Cloudflare 的 Hyperdrive 建立 `cupmaster-neon`，使用既有 Neon 資料庫的 direct（非 pooled）連線，並關閉查詢快取，讓登入和寫入後查詢讀到即時資料。把配置 ID 填進 `wrangler.jsonc`，取代全零 ID。用現有資料表驗證登入與雲端 API。[Cloudflare Neon 串接](https://developers.cloudflare.com/workers/databases/third-party-integrations/neon/)
- 在 R2 建立私有的 `cupmaster-brew-media` bucket。帳戶若還未啟用 R2，由 yiyi 檢查 R2 checkout 與超量計費條件，再決定是否啟用。[Cloudflare R2 開始使用](https://developers.cloudflare.com/r2/get-started/)
- 透過 `npx wrangler secret put BETTER_AUTH_URL` 設定為 `https://cupmaster.<workers.dev 子網域>.workers.dev`。Email 登入另需 `npx wrangler secret put BETTER_AUTH_SECRET`。Google 登入另外設定 `GOOGLE_CLIENT_ID` 與 `GOOGLE_CLIENT_SECRET`，並在 Google Cloud OAuth client 的授權重新導向 URI 加入 `https://cupmaster.<workers.dev 子網域>.workers.dev/api/auth/callback/google`。
- 本機使用 `npm run dev` 搭配 `DATABASE_URL`。Workers preview 使用 `npm run preview`，可從本機環境提供 `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` 與存放在 git 忽略的 `.dev.vars` 內的 Better Auth 變數。
- Wrangler `whoami` 顯示尚未登入。實際網址、Neon 登入、手機沖煮與驗收截圖均待 Cloudflare 帳戶接通。

- lint、typecheck、Next.js production build 與 OpenNext Worker build 通過。完整測試 1,002 通過、1 跳過（Neon 整合測試）。Windows 本機以 LF 避開 vision 測試的 CRLF 載入問題，該檔的 Git 內容沒有改。
- Wrangler preview 已啟動本機 Worker，首頁回 307、Discover 回 200、未設定 Better Auth secrets 的 session API 回 503。以本機測試 binding 驗證啟動，正式 Neon 登入待部署驗收。
- 公開部署待辦：Cloudflare 帳戶授權、Hyperdrive ID、R2 bucket、Better Auth secrets、確認公開網址與執行手機驗收。此次未套用 Neon migration。
- 升級後 `npm audit --omit=dev` 為 0 critical、3 high、7 moderate。Next.js 已不在警示清單，OpenNext 的 high 警示已解除，仍有經打包工具的 moderate 警示。此次只更新核准的套件與配套 ESLint 設定。

- 相依套件升級後重跑 lint、typecheck、完整測試（1,002 通過、1 跳過）、Next.js production build 與 Worker build，全部通過。本機 Wrangler preview 再次確認首頁 307、Discover 200、無 secrets 的 session API 503。

### 2026-12-08 部署進度

- 已將 origin/feature/camera-brew-runtime 快轉合併至 8280919，並從 Wrangler 設定移除 R2 綁定。
- Cloudflare 已登入。cupmaster-neon 已連上 Neon direct 端點，查詢快取已停用，設定 ID 已填入 Wrangler。
- 唯讀檢查確認 Neon 有 Better Auth 與沖煮紀錄的資料表，但缺少合併後雲端沖煮習慣 API 使用的 brewing_habits。依 yiyi 指示暫停公開部署，等待確認驗收範圍。Better Auth secrets、公開 URL 和手機驗收待完成。

- yiyi 確認後，Neon 已成功套用 0002 與 0003。唯讀覆核 migration 紀錄、兩張表的複合主鍵及 brewing_habits 主鍵，均正確。

### 2026-12-08 公開部署與驗收

- 公開網址：https://cupmaster.ytinliao.workers.dev 。Worker 版本 9a0e0795-ac8f-41b5-990a-92931137d838，已綁定正式 Hyperdrive。
- lint、typecheck、Next.js production build、OpenNext build 均通過。測試 1,067 通過、1 跳過。
- OpenNext 部署前以程序內的本機 Hyperdrive 占位連線通過平台預檢。正式 Worker 連線使用 Wrangler 內的 Hyperdrive ID。
- 390×844 瀏覽器模擬通過首頁到 Discover、無相機沖煮、保存與在 Journal 找回紀錄。無相機驗收使用測試時鐘推進倒數；截圖見 docs/collab/qa-2026-12/deploy/。
- Email 驗收暫停。Worker 錯誤日誌顯示 BETTER_AUTH_URL 目前不是網址。請 yiyi 在本機透過 wrangler secret put 更正網址、輪替 BETTER_AUTH_SECRET；再驗證 Email 註冊、重新登入與 session。實機驗收待完成。

- yiyi 更新 Better Auth 設定後，390×844 手機瀏覽器模擬通過 Email 註冊、清除登入 cookie 後重新登入，以及伺服器 session 與 Me 帳號狀態驗證。第五張截圖 05-email-signed-in.png 已遮蔽測試 Email。iPhone／Android 實機待驗收。
