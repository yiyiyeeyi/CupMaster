# CupMaster Base UI

所有 CupMaster 畫面的唯一基礎：字體、顏色、間距、動態與基礎元件都從這裡來。
放進 repo 的 `design/base-ui/`。目前 **v2.3**（2026-12-07）。舊檔在 `archive/1.1/`、`archive/2.0/`。

## 一句話

**生活風格雜誌（像 Standart）**：真照片、白色細手繪線、襯線大字、慢慢出現。讓人享受沖咖啡的那一刻，不是變成技術大師。**按鈕不用藍色**（鈷藍或墨黑只留給細線、手繪線，yiyi 12/3）。

## 五條鐵則

1. **先讀再做**：做任何畫面前讀本檔與 `tokens.css`。
2. **只用 token**：元件與頁面只用第 2 層（`--color-*`、`--text-*`、`--space-*`、`--dur-*`…）和第 3 層（`--btn-*`、`--pill-*`…）。不寫死色碼、字級、間距、時長。
3. **先用現成元件**：按鈕、輸入、選項、圖示、照片舞台等一律 import `components/`，不在頁面裡另刻一套。
4. **缺元件先補進 Base UI**：新元件加到 `components/`＋`components.css`＋`showcase.html`，再拿去頁面用。
5. **改 token 要走流程**：說明理由 → yiyi 同意 → 改 `tokens.css` → 在 `CHANGELOG.md` 升版（改值 2.x，改結構或風格 3.0）。

**形狀一律圓角**：按鈕、chip、照片頁外框鈕都是膠囊（`--radius-pill`），跟原型的分頁列、小鈕、關閉圓鈕一致。不可以單獨把某個元件改成方角（yiyi 12/7）。輸入框只有底線，不算。

## 兩種頁面

| | 紙頁 | 照片頁 |
|---|---|---|
| 用在 | 設定、列表、表單、日誌、豆櫃 | 沖煮、品鑑、結尾、分享、看別人的杯 |
| 底 | 白 `--color-bg` | 真照片或影片（`PhotoStage`），沒有照片時用暖深底 `--color-photo-bg` #16120E |
| 字、線 | 墨黑 #1E1F22 | 白；次要字 62%、分隔線 55%、細框 26% |
| 主要動作 | `Button`（墨黑實心，一頁一個） | `OutlineButton`（白細框、襯線字，一頁一個） |
| 次要動作 | `Button variant="secondary"`、文字鈕 | `GlassPill`（半透明小鈕）、`HandIconButton` |

照片與文字之間一律用漸層淡出（`--scrim-*`），不切硬邊。照片套 `--photo-film`（降對比、降飽和、微霧）。**照片取樣出來的顏色當底時照原色用，不調暗、不混色。**

## 視覺規則

**顏色**
- 按鈕、強調、焦點環一律墨黑（照片上用白）。鈷藍不上按鈕，只能用在小線條、手繪線（哪些地方用白、藍、黑還在研究）。
- 狀態色（綠、琥珀、紅）只給錯誤與成功訊息，不拿來裝飾。

**字**
- 襯線（Noto Serif TC）＝內容：照片頁的一句話、結尾那段話、選項字、主鈕。
- 無襯線（Instrument Sans + Noto Sans TC）＝介面：日期、說明、小鈕、輸入。
- 字要大、要是主角。照片頁一句話 29px、結尾段落 22px、選項 20px。

**線條與圖示**
- 手繪線＝人的筆跡：底線、分隔線、圖示、人物和杯子線稿，全部用 `handPaths.ts` 的路徑。
- 線一律細（1.2–1.6px）、圓頭、有一點歪。不用系統圖示、emoji 或實心圖示。
- 沒有彩色杯子：杯、頭、手都是白色或墨黑的線稿。

**剪紙**
- 2.0 起剪紙只留在豆櫃與收藏（豆袋、層板、撕紙條）：在那些頁面的外層加 `.cm-papercut`，紙元件才會有毛邊。其他紙頁的按鈕、開關、chip 是乾淨的平面色塊。

**卡片與裝飾**
- 能用排版、留白、手繪分隔線解決的，就不要框、不要卡片、不要陰影。
- 物件（去背豆袋）可以有落影 `--shadow-object`，介面元素沒有。

## 動態規則

- **一次只動一件事**，順著閱讀動線：照片 → 日期 → 那句話 → 分隔線 → 下一步 → 按鈕。
- **慢**：文字浮上來 1.8 秒（`--dur-rise`）、線畫出來 1.6–2.2 秒（`--dur-draw*`）、換頁淡入淡出 0.8–1.2 秒。段落間隔約 1 秒。
- **使用者控制節奏**：點畫面任何地方＝下一步或全部快速出現（`RiseGroup` 的 `data-skip`，0.5 秒）；可以回上一步。
- 不要按住、拖曳、旋轉這類小遊戲；不要彈跳、閃爍、無限循環。
- `prefers-reduced-motion` 時所有時長歸零（token 已處理）。

## 分享

- 分享畫面跟著頁面風格（照片、白襯線字、手繪線），不另做白底介面。
- `SharePicker`：像挑相片濾鏡，左右滑或點下面小圖選樣子；**只有選中那張在播**。
- 每張卡都放一個 `QRMark`：小（30px）、85% 透明、沒有底、沒有字，掃了拿配方。
- 卡片上要看得到配方（粉量、水量、比例、時間）。
- 豆袋：`GlassPill`「＋ 加豆袋」放在卡片左下外面，不擋圖；按了把 `BagSticker` 放到每種卡片適合的位置。
- 動作：存成圖片、存成影片（只有影片卡能按）、QR 碼、傳給朋友（Web Share，不支援時複製連結）。

## 頁面骨架（照片頁）

- 左上 `NavButton kind="back"`（返回）；右上 `GlassPill`（例：再沖一杯 ›）＋ `NavButton kind="house"`（回主頁）。
- 主要動作 `OutlineButton` 放最下面。
- App 底下有分頁列，這些頁面在其中一個分頁裡。照片頁的內容區不要再做自己的底部分頁。

## 寫樣式的規則

- **class 一律加 `cm-` 前綴**。頁面自己的 class 也要加頁面前綴（例 `tf-`），不要用 `.note`、`.pl`、`.line` 這種短名：品鑑頁就因為撞名壞過兩次。
- 分享卡放在 Shadow DOM 裡（或整套 `cm-card-` 前綴），卡片樣式不會漏到頁面。
- 改完樣式，每一步都要截圖看過，不能只看改到的那一頁。
- 狀態只用 data 屬性：Base UI 的 `[data-disabled]` `[data-checked]` `[data-pressed]` `[data-invalid]` `[data-starting-style]`…，照片頁元件用 `[data-on]` `[data-done]` `[data-open]` `[data-skip]`。鍵盤焦點用 `:focus-visible`（紙頁 `--focus-ring`、照片頁 `--focus-ring-photo`）。
- 觸控目標 ≥ 44×44。只有圖示的按鈕一定要 `aria-label`。手繪線、手寫註記一律 `aria-hidden`。

## 檔案

| 檔案 | 內容 |
|---|---|
| `tokens.css` | 三層 token：1 原始 `--p-*`（只在本檔內引用）→ 2 語意 → 3 元件 |
| `components.css` | 元件樣式，只用 token。前半是紙頁元件，後半「2.0 照片頁元件」 |
| `components/*.tsx` | 紙頁：`Button` `TextField` `Checkbox` `Switch` `RadioGroup` `Chip` `Stepper` `ConfirmDialog` `ToastProvider/useToast`；豆櫃：`TornSlip` `HandNote` `BrewTimeline` `CabinetLink` `PaperFilters` |
| `components/PhotoKit.tsx` | 照片頁：`PhotoStage` `Rise` `RiseGroup` `PenDivider` `PenUnderline` `HandIcon` `HandIconButton` `NavButton` `GlassPill` `OutlineButton` `OptionWords` `LineInput` `Banner` `QRMark` `BagSticker` |
| `components/AppKit.tsx` | 2.1 App 頁面：`SettingsGroup` `SettingLink` `SettingSwitch` `PickList` `TwoTapDanger` `WelcomeBlock` `ProfileHeader` `WordRank` `AuthOptions` `TrySlider` `KeepList` `PageDots` `AlignRing` `PourPath` |
| `components/SharePicker.tsx` | 分享選樣子 |
| `components/handPaths.ts` | 手繪圖示與線的路徑：send qr card vid img plus close back house、分隔線、底線 |
| `assets/` | showcase 用的示意照片與豆袋（不是正式素材） |
| `showcase.html` | 一頁看完所有 token 和元件（直接用瀏覽器打開） |
| `CHANGELOG.md` | 版本紀錄 |

## 怎麼接進 Next.js

```bash
npm i @base-ui/react@^1.9.0
```

```tsx
// src/app/layout.tsx
import '@/../design/base-ui/tokens.css';
import '@/../design/base-ui/components.css';
import { PaperFilters, ToastProvider } from '@/../design/base-ui/components';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body className="cm-app">
        <PaperFilters />{/* 豆櫃、收藏頁的剪紙需要 */}
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
```

## 字型

- Instrument Sans（400/500/600）、Noto Sans TC（300/400/600）、**Noto Serif TC（400）**、Reenie Beanie 用 `next/font/google` 載入，`display: 'swap'`，family 名稱對上 `--p-font-*`。
- 四套都是 SIL OFL 1.1：免費商用、可打包。App 的「關於／授權」頁附上 OFL 授權文字即可。
- 中文手寫字＝辰宇落雁體（yiyi 12/3 定案，不要換成斜體襯線）：`--font-hand-zh`，只用在小筆記。它的授權有保留字型名稱，子集化後要改名（token 裡叫 "CM Hand ZH"）。英文、數字手寫＝Reenie Beanie。
- 上線前把 `fonts/ChenYuluoyan-OFL.txt` 換成原始 repo 的 OFL.txt 全文。

## App 頁面規則（2.1）

- **我**：一進來就看得出有沒有登入。沒登入＝`WelcomeBlock`（一句話＋一顆「登入或註冊」）；登入後＝`ProfileHeader`（頭像字母、名字襯線、開始沖的時間）。頁首只放一個齒輪，不寫「我」大標。
- **設定在齒輪後面**，分組固定：帳號（Email、密碼、Google）／偏好（語言、單位、外觀）／沖煮（鏡頭、聲音、震動）／通知／隱私／其他，最後登出、`TwoTapDanger` 刪除帳號（按兩次）。單選子頁用 `PickList`，選完打勾後自動返回。
- **登入**整頁從下面升上來：照片＋`AuthOptions`（Google、Email、先不登入、條款）。Google 標誌是唯一允許的彩色（品牌規定）。Email 錯誤寫在欄位下，鍵盤打開時內容跟著上移（visualViewport）。
- **常說的味道**用 `WordRank`：最常說的一個字放大加底線，其餘用「/」排一行，不做文字雲。
- **學手沖**一課＝`TrySlider` 小實驗（整塊可以左右撥，每格有震動）＋`KeepList` 記住三件事＋一個動作＋下一篇。多頁引導用 `PageDots`。
- **沖煮對準**（開鏡頭時）：`AlignRing` 放在畫面正中、大小適中，不放大超出螢幕；對準前「開始」不能按。注水指引用 `PourPath` 畫**真實錄下來的路線**（位置、速度、停頓都照原樣），不是裝飾。關鏡頭時不顯示。
- **藏起來的浮層**：只要有 `pointer-events:auto` 的子元素，父層隱藏時要把子元素也設 `pointer-events:none`（12/7 隱形的示範鈕蓋住齒輪，點齒輪跑出別的面板）。
- **撞名紀錄**：`.alt`（被全域設成 display:none）、`.grp`、`.top`、`.ck`、`.lk` 都撞過。新 class 一律加前綴。

## 已知例外

- `PaperFilters.tsx` 內 `feFlood` 用 `#000` 與 0.13 / 0.12：SVG filter 讀不到 CSS 變數，數值對應 `--shadow-1`、`--shadow-2`。
- 豆袋照片、手繪路徑、人物線稿屬素材，不算元件色。
- `AuthOptions` 的 Google 標誌四色寫死在 `AppKit.tsx`：Google 品牌規定不能改色。
- 示範影片（Tetsu Kasuya）只是暫用的第三方畫面，上線前一定要換掉。

## 還沒定

- 剪紙的範圍（目前照「只留給豆櫃和收藏」做，等 yiyi 確認）。
- 第二批紙頁元件（Select、Menu、Tabs、Tooltip、Popover、Accordion）等頁面用到再補。
- App 底部分頁列的樣子。
