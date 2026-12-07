# CHANGELOG

## 2.3.0 · 2026-12-07（全部統一圓角）

- 按鈕（`--btn-radius`）、Chip、OutlineButton 都改成 `--radius-pill`。yiyi：原型裡其他東西都是圓角，不可能單獨一個東西變方角。之後全 App 一律圓角。

## 2.2.1 · 2026-12-07（按鈕改回方角）

- `--btn-radius` 改回 `--radius-none`。yiyi 看了圓角膠囊覺得完全不對勁。

## 2.2.0 · 2026-12-07（按鈕改圓角膠囊）

- `--btn-radius` 由 `--radius-none` 改成 `--radius-pill`：yiyi 選了原型一直在用的圓角墨黑膠囊，所有用 `Button` 的地方一起變。

## 2.1.0 · 2026-12-07（App 頁面元件）

把原型 v40–v46 新做、yiyi 看過的東西收進來。沒有改既有 token 的值。

- **新元件**（`components/AppKit.tsx`，以 @base-ui/react 的 Switch、RadioGroup、Slider、Button 為底，TypeScript strict 通過）：SettingsGroup、SettingLink、SettingSwitch、PickList、TwoTapDanger、WelcomeBlock、ProfileHeader、WordRank、AuthOptions、TrySlider、KeepList、PageDots、AlignRing、PourPath。
- **新 token**：`--font-hand-zh`（辰宇落雁體，子集改名 "CM Hand ZH"）、`--color-surface-sunk`；元件層 `--set-row-h` `--avatar-size` `--welcome-title` `--try-*` `--dots-*` `--wordrank-*` `--pour-route-dash` `--align-band-opacity`。
- **規則**：我＝一進來看得出登入狀態；設定在齒輪後面、固定分組；登入頁樣式；學手沖一課的結構；對準圈置中、大小適中；注水路線用真實錄下的軌跡；隱藏浮層要關掉子元素點擊；撞名清單。
- **文字修正**：「不用藍色」改成「按鈕不用藍色，細線可以」（yiyi 12/3）；中文手寫字恢復辰宇落雁體（yiyi 12/3）。
- showcase 加「2.1 · App 頁面元件」一節（`showcase-appkit.js`）。2.0 舊檔在 `archive/2.0/`。

## 2.0.0 · 2026-12-02（整理成雜誌風）

方向從「白底＋鈷藍＋剪紙」換成「生活風格雜誌」：真照片、白色細手繪線、襯線大字、慢節奏。依據是 12/1–12/2 品鑑、結尾、分享頁定下來的做法。

- **兩種頁面**：紙頁（白底墨黑）與照片頁（照片或暖深底 #16120E、白字白線）。新增照片頁 token：`--color-photo-bg`、`--color-on-photo-*` 四階白、`--color-glass*`、`--color-banner`、`--scrim-top/read/bottom/dim`、`--photo-film`、`--photo-blur-bg`。
- **字**：新增襯線 `--font-serif`（Noto Serif TC）與內容字級 `--text-display` 29、`--text-title` 24、`--text-sentence` 22、`--text-option` 20、`--text-note` 19、`--text-button-serif` 16。拿掉 `--font-hand-zh`、`--text-hand-zh`（中文筆記改用襯線）。
- **線**：`--line-pen` 由 2.4 改成 1.4，新增 `--line-pen-thin` 1.2、`--line-pen-figure` 1.6。
- **動態**：新增慢節奏 `--dur-fade` .8s、`--dur-fade-long` 1.2s、`--dur-rise` 1.8s、`--dur-draw` 1.6s、`--dur-draw-long` 2.2s、`--dur-skip` .5s、`--ease-rise`。
- **藍色完全移除**：第 1 層不再留鈷藍值；`--p-gray-*` 改名 `--p-ink-*`；字級原始值併進第 2 層。
- **剪紙縮到豆櫃與收藏**（待 yiyi 確認）。
- **新元件**（`PhotoKit.tsx`、`SharePicker.tsx`、`handPaths.ts`）：PhotoStage、Rise／RiseGroup、PenDivider、PenUnderline、HandIcon（send qr card vid img plus close back house）、HandIconButton、NavButton、GlassPill、OutlineButton、OptionWords、LineInput、Banner、QRMark、BagSticker、SharePicker。已用 @base-ui/react 1.9 + React 19 實際渲染並通過 TypeScript strict。
- **規則**：class 一律加前綴（品鑑頁因 `.note`、`.pl` 撞名壞過）、改樣式後每一步截圖、分享跟著頁面風格、QR 要淡、App 有底部分頁列。
- 1.1 舊檔保留在 `archive/1.1/`。

## 1.1.0 · 2026-12-02（yiyi 決定）

- 拿掉鈷藍：`--color-primary`、`--color-ink-line` 改成墨黑 #1E1F22，按下用 #000，淡底 #EFEFF0。理由：藍色會跳出生活風格雜誌的感覺。
- 底色不必每頁純白：有照片的頁面可用照片取樣色當底（不調暗、不混色）。
- 鈷藍原始值留在第 1 層只供舊稿對照，不准再引用。

## 1.0.0 · 2026-11-26（yiyi 確認鎖定）

- 中文筆記網頁版用 Noto Sans TC（`--font-hand-zh`，20px，當時用鈷藍），不另外下載字型。yiyi：手寫字晚一步才出現不好看；辰宇落雁體留給之後的 App 版（字檔在 `fonts/`，目前不載入）。
- 說明字調深（#74767C）、新增三個狀態色照 0.9 保留；yiyi：「先這樣，不 OK 再改」。

## 0.9.0 · 2026-11-26（草稿，等 yiyi 確認鎖定）

- 從畫布 Base 板與 `v19-paper-line-spec.md` 整理成三層 token，沿用 `--cm-*` 的值。
- `--color-text-faint` 由 #8C8E94 調深為 #74767C：舊值對白底只有 3.28:1，12px 說明字不過 WCAG AA；新值 4.54:1。舊色留作 `--color-decor-faint`，只給裝飾。
- 新增狀態色：success #2E6B4E、warning #7A4E00、danger #B3261E（皆 ≥ 5.9:1）。
- 新增焦點環、圓角（剪紙直角，圓形元件用 pill）、陰影三級（只有紙影）、動態（3 條曲線、3 個時長）、z-index。
- 第一批元件以 `@base-ui/react` 1.9 包好並實際渲染驗證：Button、TextField、Checkbox、Switch、RadioGroup、Chip(Toggle)、Stepper(NumberField)、ConfirmDialog、Toast；CupMaster 專屬 TornSlip、HandNote、BrewTimeline、CabinetLink。
