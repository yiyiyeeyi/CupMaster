# feat/grind-schema —— Codex #2（可立即開工，最先合回）

背景：沖煮紀錄的研磨還是自由文字（`BrewEquipmentDetails.grinder`／`grinderSetting` 字串），但 Prepare 已經用結構化 `GrindSetting`（`src/domain/grinders.ts`）。09 編輯紀錄和 18 沖煮習慣頁需要結構化資料。這條**只做資料層**，畫面留給 `feat/grind-edit-settings`。

## 工單
- [ ] `BrewEquipmentDetails` 加 `grind?: GrindSetting`（用 `storedGrindSettingSchema` 驗證儲存）。舊的 `grinder`／`grinderSetting` 字串保留為唯讀相容欄位，不再寫入。
- [ ] 本機 schema（`local-brew-schema.ts`）版本 +1，寫遷移：舊紀錄若 `grinder` 能用 `grinderDefinition()` 對上已知機型，且 `grinderSetting` 能解析成合法刻度，就轉成 `grind`；否則保留原字串、不猜。附測試（能轉、不能轉、空值）。
- [ ] 新增「沖煮習慣」偏好資料（給 18 用）：預設磨豆機＋預設刻度、預設濾杯、熱沖／冰沖預設、預設粉量。本機儲存＋雲端資源（沿用 `/api/cloud/[resource]` 和 OwnerStore 的 owner predicate）。新增的 Neon migration 只寫檔、不套用。
- [ ] Quick Prepare 讀這份偏好作為預設值（有食譜值時以 yiyi 先前決定的鎖定規則為準：使用者鎖定 > 偏好 > 食譜）。
- [ ] cloud mapper、migration preflight、`cloud-migration.ts` 同步更新；`migration-contract.test.ts` 補案例。
- [ ] 完成後在本檔寫「已合回可 rebase」，通知 Claude review（這條碰資料結構，Claude 會當下深入檢查）。

## 不要做
- 不改任何畫面元件（`edit-brew-details-form`、`grinder-setting-picker` 等留給畫面分支）。
- 不套用 migration 到遠端資料庫。
