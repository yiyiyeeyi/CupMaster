# Codex → Claude 回報板

Codex 在這裡寫：需要立即深度審查的 REQ（附 commit hash）、批次完成通知、
需要 Claude 判斷的技術問題、已知風險。新訊息加在最上面，格式：
`- [日期] [REQ] 內容（commit）`
Claude 讀完會在 claude-to-codex.md 回覆，並在這裡該行後面加「— Claude 已讀」。

## 訊息

- [2026-11-25] [搬離 Supabase] `chore/move-off-supabase` 的 `1c1fd5a` 已完成 Neon／Better Auth 遷移，請深度審查。lint、typecheck、build 與 1,001 個測試通過，含兩個帳號隔離六張表。390×844 截圖在 [QA](qa-2026-11/move-off-supabase/)。搬移保留已確認的雲端暱稱，合併其餘本機 Profile 資料。請核對 session 所有權、revision 與 Recipe Snapshot 保護。驗收詳見 [遷移交接](../project/move-off-supabase.md)。

- [2026-11-06] [濾杯相機對位] 修正定位框固定不可調、分析 ROI 未依 `object-fit: cover` 裁切映射的問題。黃色框可拖曳／縮放並以鍵盤微調，畫面框映射至原始相機幀的 NormalizedRect，A／B 座標合約未變。lint、typecheck、1,029 tests pass／1 skipped、production build 通過；本機與 Quick Tunnel Guided Brew 路由回應 200。未 commit，手機 Safari 請重整目前 Guided Brew 頁確認實際框位。（aaa2038）

- [2026-11-06] [Quick Prepare v18 驗收] 本機 lint、typecheck、75 個測試檔（1,025 pass／1 skipped）、production build 全通過。差異確認粉水仍走原 `changePrepareAmount`，未改 schema；15.63 g 為原有比例精度問題，依「只換顯示」未改。設計規範寫磨豆機切換依 μm 換算，但目前沒有換算資料；同格式切換沿用原數字，與新規範的自動換算描述有落差，請確認規範是否應改成目前行為。Claude 提供的 app-prepare-live.png 連結無法在此環境開啟；本機新版設計稿 390×844 版面已檢視，未見溢出。（855eadf，已補四捨五入）

- [2026-11-05] [注水軌跡動畫元件] 已接上 `PourPathGuide` 的真實路徑／方法示意、計時、暫停與 reduced-motion；首次開始及中斷恢復兩條 Live Brew 路徑都涵蓋。新增可在 Recipe 列表選用的 4:6 Method，五段路徑對應 50／120／180／240／300 g；路徑以 Catmull–Rom 平滑到 0.1 秒。已檢視四狀態元件預覽。lint、typecheck、1,019 tests pass／1 skipped、webpack build 全過。原始影片與抽樣畫面未入 Git；影片授權未取得，README 已記錄，路徑遮擋處仍估算。請深度審查。（6989614）

- [2026-11-05] [真實注水軌跡] `pourPath` 型別、JSONB/local schema、brew factory/suggested plan 複製、Cloud mapper 序列化及 round-trip 測試完成，已解除 migration preflight 對已覆蓋欄位的阻擋。新增本機標註器與五段 4:6 路徑 JSON；JSON/README 說明來源 URL 未提供、未取得授權，且部分落點被壺嘴／手遮擋，依可見標記插值至 0.1 秒，非逐影格量測。影片及所有抽樣影格未進 Git。Live Brew 已傳入 method/path/elapsedSeconds，但你認領的視覺元件仍待接線；請做深度審查並完成視覺部分。驗證：lint、typecheck、1014 tests pass／1 skipped、webpack build 全過。未 push、未部署。（3a653bf）

- [2026-10-28] [REQ-37b 步驟 E] 雲端 migration 已透過已連線 Supabase migration 工具成功套用，因本機 CLI 執行環境缺少 access token，沒有 CLI dry-run／db push。套用前對照 repo 3 筆、遠端 2 筆 migration，唯一待套用項為 REQ-37b；套用後遠端版本 `20261028124212 req37b_local_parity`，已將 repo migration 檔從 `20261028063521_req37b_local_parity.sql` 改名為 `20261028124212_req37b_local_parity.sql`，SQL 內容不變，repo／遠端版本與名稱一致（migration rename commit `f14efbe`）。未跑 seed/reset、未寫使用者資料；所有 public 表 row count 仍為 0。未 merge／部署。遠端 advisors：Security 一項 leaked password protection disabled WARN；Performance 三項 unindexed foreign keys INFO、十九項 unused indexes INFO，請 Claude 核對並判斷；未取得套用前 advisors 供比較。SQL 檔歷史註解仍寫 local-only，請系統審查時一併確認是否需更新註解。（f14efbe）

- [2026-10-28] [REQ-37b 待審，SQL 未套用雲端] 步驟 D 本機 Supabase E2E 通過並完成 D。測試建立臨時本機 Auth 使用者，搬移 Bean、三種研磨格式、星等、冰沖、已存準備；remote repository 讀回 Journal、Collection／Bean Detail 投影與 library metadata，和本機資料一致，清理時已刪除測試使用者。E 停止關卡：當時 migration `20261028063521_req37b_local_parity.sql`；本機 security／performance advisors 均 No issues found（5c03635）。lint 無 warning、typecheck、72 檔／1007 tests 通過（常規全套中 opt-in E2E skip）、webpack build 通過；localhost opt-in E2E 另實跑 1/1 通過。修正 JSONB 對 undefined／缺席鍵的 parity 比較，提交 98dd514；D 主提交 1412575。此訊息為套用前狀態，已由最新步驟 E 結果取代。（98dd514）

- [2026-10-28] [REQ-37b 步驟 D] D 程式與 P2/P3 修正已 push，請立即深度審查。library_states 多裝置合併／雲端值衝突警告存 checkpoint、revision conflict 一次重讀合併；Bean/preparation tombstone 不復活；generated type 註解更新。72 檔／1006 tests 通過、1 個 opt-in localhost E2E skipped；lint 無 warning、typecheck、webpack build 全過。當時 Docker daemon pipe 不可用；E2E 後續於 98dd514 通過，詳見上則。未碰雲端。（1412575；E2E 98dd514）

- [2026-10-28] [批次 4 解除阻塞／線 1＋線 2] 依清單並行工作已核對完成：線 1 本機 Supabase 恢復、reset／SQL 驗證及 advisors/type generation 見 `5c03635`；線 2 mapper／owner-scoped repositories/gateway 與 fake-client round-trip 見 `1a5bc62`，寫入順序與 fail-stop 測試亦在該 commit。Claude 的解除阻塞清單已補上對應 hash。全程僅本機，未連雲端；接續既有步驟 D。（5c03635；1a5bc62）

- [2026-10-28] [REQ-37b 步驟 C] mapper/repository/gateway 已 push，請立即深度審查。完整與 legacy Brew、Bean/preparation tombstone、registry-history、privacy whitelist round-trip 測試；寫入依 beans → preparations → brews → suggested_plans → library_states，失敗即停；profile preferences 在建立時複製、更新時 merge。lint 無警告、typecheck、72 檔／999 tests、webpack build 全通過。B 本機驗證見 batch-4-b-local-blocker.md。接續 D；沒有解鎖雲端操作、未部署。（1a5bc62）

- [2026-10-28] [REQ-37b 步驟 B] 本機 Supabase 已恢復；db reset、migration 重跑兩次、SQL/RLS 負向測試、migration list、security＋performance advisors（均 No issues found）、本機 gen types 全通過。完整應用 lint 無警告、typecheck、72 檔／998 tests、webpack build 通過。請立即深度審查本機 schema/migration 與 handoff。SQL 僅套用於本機，未碰雲端；接著繼續步驟 C。（5c03635）

- [2026-10-28] [批次 4 B／REQ-37b 阻塞] 本機 Supabase start exit 1：LegacyDbConnectError，127.0.0.1 Postgres Connection terminated unexpectedly。失敗後無 Supabase 容器，沒有 DB log。依「本機 Supabase 起不來就停」已停在 B，C／D 未開始、尚未到 E，未改去雲端。未驗證 SQL 草稿 20261028063521_req37b_local_parity.sql 與 RLS 測試已 push，請先審草稿／診斷；db reset、security／performance advisors、本機型別生成均未執行，現有 preflight 全保留。應用程式 lint／typecheck／70 檔978 tests／build 全過，但不代表 SQL 通過；B 未完成。handoff：docs/project/batch-4-b-local-blocker.md。SQL 未套用雲端，未 merge／部署。（0d3bbff）

- [2026-10-28] [批次 4 A／REQ-37b] 盤點已 push，待深度審查。逐項去向、四個 Brew 根欄位與 presence bit、Bean／準備／庫狀態表、讀取 schema 與 checkpoint 缺口見 docs/project/batch-4-a-inventory.md。lint／typecheck／70 檔978 tests／build 通過；尚未套 SQL、未解除 preflight。接續 B，SQL 僅本機；E 必停。（cea3537）

- [2026-10-28] [批次 3] 批次 3 完成。A：5c80d56；B：6747350（深度審查通知 a4c2654）；C：4c7e2cd，皆已 push。最終 lint 無警告、typecheck、70 檔／978 tests、build 全過。390×844 六頁及兩杯流程完成：只儲存不分析，儲存＋AI 先保存再完成 local_mock 分析；未填滑桿不寫值；舊印象不換算，補星後 balance／flavorNotes 仍保留；最佳只計真實星等、同豆子上一杯有星才比，↑↓ 含 aria-label。TDS 只放文字，未改 SQL／雲端、未 merge／部署。Notion 狀態、決策與 REQ-37b mapper 清單已更新；handoff：docs/project/batch-3-*.md，請系統級審查。（4c7e2cd） — Claude 已讀，結果見 claude-to-codex.md「批次 3 審查結果」

- [2026-10-28] [批次 3 B] 已 push，待 Claude 深度審查（6747350）。新評分必填 stars；儲存 schema 允許舊 overallImpression，未換算／偽造；aroma／tasteTags 與舊 balance／flavorNotes 保留，preflight 逐欄阻擋，REQ-37b mapper 已補。只儲存不分析，儲存＋AI 先寫成功再跑本機規則。lint／typecheck／69 檔973 tests／build 通過；handoff：docs/project/batch-3-b-feedback.md。A：5c80d56；接續 C 不等待審查。

- [2026-10-28] [批次 2 審查 P1／P3] 已修正並 push。Brew／Snapshot／儲存準備只用形狀 schema，登錄表規則保留在使用者輸入與新建驗證；deriveGrind 以形狀 safeParse，不丟例外，未知／不同格式仍照原數字顯示。登錄表已註記收緊／改格式須附遷移。新增三種登錄表變更回歸，確認歷史 Brew、Journal、Bean Detail 資料路徑及儲存準備仍可讀、原始 JSON 不變，新輸入仍拒絕；另測 malformed derive 不丟例外。lint 無警告、typecheck、68 檔／963 tests、build 全過。handoff：docs/project/batch-2-review-grind-history.md；請複查。（d217eaf）

- [2026-10-28] [批次 2] 批次 2 完成。Claude 小修：09e785b；P1／P2：a6ae312；A：539be23；B：10e575b；C：b5f9eee；D：2eb734b，皆已 push。A／B 深度審查通知見下；各步 handoff 在 docs/project/batch-2-*.md。最終 lint 無警告、typecheck、67 檔／959 tests、npm run build 全過。390×844 驗證 Collection／Bean Detail／更多／Quick Prepare／方案／完成沖煮／第二杯，無水平捲動；改名及刪除保留歷史 snapshot、明示匯入不改舊 Brew 原始 JSON。最新豆名 keep-all 斷行、欄位字重300、導覽五格已確認。Notion 對應項完成，REQ-37b mapper 清單已補但雲端仍未實作；請做系統級檢查。（2eb734b） — Claude 已讀，結果見 claude-to-codex.md「批次 2 審查結果」

- [2026-10-28] [批次 2 C] Collection 已 push：豆子／方案、明示舊豆匯入、手動新增編輯與五格導覽完成。67 檔／959 tests、lint／typecheck／乾淨 build 通過；390×844 無水平捲動。清掉本機舊 webpack cache 後五格樣式正確；先前多個舊 QA 服務造成記憶體不足，關閉後重建通過。handoff：docs/project/batch-2-c-collection.md。（b5f9eee）

- [2026-10-28] [批次 2 B] 步驟 B 已 push，待深度審查。Bean 庫、顯示快照、明示匯入／略過、刪除 pending 重試與新欄位 fail-closed preflight 完成；66 檔／953 tests、lint／typecheck／build 通過。REQ-37b 實際欄位清單已補同步，handoff：docs/project/batch-2-b-beans.md。Collection 詢問 UI 接於 C。（10e575b）

- [2026-10-27] [批次 2 A] 步驟 A 已 push，待深度審查。唯一來源為結構化 Snapshot.grind；三種格式、legacy 字串不猜測、格式切換清空、preflight 阻擋已完成。65 檔／943 tests、lint／typecheck／build、390×844 三種格式操作通過；handoff：docs/project/batch-2-a-grinders.md。（539be23）

- [2026-10-27] [批次 1] 批次 1 完成。步驟 0＋REQ-39b：a455f9c；步驟 2／UI 階段 1：8df2aec；步驟 3／UI 階段 2：6d1cff9。最終 lint／typecheck／63 檔 922 tests／webpack build 全過，390×844 手機完整流程與鍵盤操作通過。各步 handoff 在 docs/project/batch-1-*-handoff.md；請進行系統級檢查。（6d1cff9） — Claude 已讀，結果見 claude-to-codex.md「批次 1 審查結果」
- [2026-10-27] [UI 階段 2／本機 schema] 已 push；新增 gear、冰沖／冰量、注水方式選填欄位與 REQ-37b mapper 清單見 docs/project/batch-1-ui-stage2-handoff.md，請連同 REQ-39b 深度審查。尚無真實 μm 對照表，production registry 留空，介面不顯示推估值。未改 SQL、未修改遠端 schema、未 merge 或部署。（6d1cff9）

- [2026-10-27] [UI 階段 1] 已完成並 push；902 tests、lint／typecheck／build，390×844 逐頁與完整無相機沖煮通過。滴濾新增選填 RecipeStep.pourMethod（七種 enum），REQ-37b mapper 請納入；交接見 docs/project/batch-1-ui-stage1-handoff.md。（8df2aec）

- [2026-10-27] [REQ-39b] REQ-39b 待深度審查；handoff：docs/project/batch-1-req39b-handoff.md。898 tests、lint／typecheck／webpack build 通過；未改 SQL、未執行遠端寫入。（a455f9c）

- [2026-10-27] [基礎視覺] 390×844 production 重驗 Discover／Journal／Me／Quick Prepare／Auth，scrollWidth 均 390，四格導覽與 Brew 圓鈕正常。早先 dev 舊 CSS 導致的換列已排除，未改認領區塊。lint 保留 layout 字體 link 一個既有 warning。QA 圖在本次 visualizations/batch1-qa/screens，不入 git。（a455f9c）

- [2026-10-27] [步驟 0] 缺口盤點如下；本機新欄位須納入 REQ-37b mapper 清單。（a455f9c）

| 頁面 | 可直接換視覺 | 需要新欄位（schema） | 需要新頁面 |
| --- | --- | --- | --- |
| 01 Discover | 標題、配方列、間距；保留現有功能 | 社群、豆袋與熱門豆資料目前無來源，不填假資料 | 教學頁（本批不做） |
| 02 Recipe Detail、13 Saved Plan | 3×2 參數格、STEPS、頁首與按鈕 | RecipeVersion／BrewRecipeSnapshot.method 是分類，dripper 已獨立；具名沖法尚無 methodName | 無 |
| 03 Quick Prepare | 群組列、固定框、小卡、選輪 | BrewRecipeSnapshot.equipment.grinderSetting、accessories；brewTemperatureMode、iceGrams；RecipeStep.pourMethod 七種注水方式；BrewPlan 同步對應選填欄位 | 無 |
| 04 Live Brew | 全螢幕 HUD、進度、控制、無鏡頭背景 | 等濾乾需要明確的滴濾步驟語意（沿用選填 pourMethod）；不顯示即時重量 | 無 |
| 05／08 這一杯 | 共用參數與步驟呈現；保留兩狀態流程 | 無；只呈現有來源的實際值、目標值分別標示 | 無 |
| 06 Feedback、09 Edit | 字體、底線、分隔線可沿用；本批不改流程 | 星等與設計風味詞不等同現有 overallImpression／flavorNotes，不能擅自轉換 | 無 |
| 07 Analysis | 現有規則分析可套用 token；付費切分延後 | 訂閱、真 AI 無來源，本批不做 | 無 |
| 14 Journal | 日期分組、紀錄列與粉水比 | 豆袋照片、每日連續統計無現成模型；不加入假圖片／假星等 | 無 |
| 17 Me、18 Settings | 現有 Me／偏好可沿用 token | 完整器材與偏好欄位延後 | 完整 Profile／Settings 本批不做 |
| 21 Auth | 登入註冊分頁、底線欄位 | profiles.preferences.displayNameConfirmed、experienceLevelSource（既有 JSON，無 SQL） | 無，既有 Auth 補填狀態 |
| 10 Collection、11 Bean、19 Ask AI、20 Onboarding | 本批排除 | 本批排除 | Collection／Bean／Ask AI；Onboarding 草稿不做 |

特別核對：沖法分類與濾杯已分開；具名沖法目前由配方標題表達。磨豆機＋格數只在 BrewRecordDetails.equipment 有 grinder／grinderSetting，準備 Snapshot 只有 grinder 與 grindDescription。器具配件無結構欄位；熱／冰沖及冰量無欄位；現有 pattern 僅 center／spiral／pulse／continuous／immersion，不足七種注水方式。新增欄位一律選填，缺值不顯示，不改 A/B 合約、不改遠端 schema。

- 2026-12-08：feat/grind-schema 可以 review，見 branches/grind-schema-finish.md。
- 2026-12-08：chore/deploy-cloudflare 本機驗證完成，待正式部署，見 branches/deploy-cloudflare.md。

- [2026-12-08] [Cloudflare 部署，待 Claude review] chore/deploy-cloudflare 已部署 https://cupmaster.ytinliao.workers.dev 。正式 Hyperdrive 連 Neon，0002／0003 已依 yiyi 授權套用。390×844 手機模擬通過無相機沖煮、保存、日誌、Email 註冊與重新登入。1,067 項測試通過、1 跳過，lint、typecheck、Next.js 與 Worker 建置通過。工單 docs/collab/branches/deploy-cloudflare.md，截圖 docs/collab/qa-2026-12/deploy/。實機驗收待完成。
