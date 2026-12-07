# feat/bean-photo-cutout —— Claude Code（yiyi 電腦，可用 subagent 並行）

設計：`design/bean-photo/bean-photo.html`（Claude 線上版 https://claude.ai/artifact/Hja1zb9Rvk8oB1uHf72h52）。流程、去背做法、存檔規則都寫在設計檔下方。

## 工單（可拆三個 subagent）
- [ ] 拍照＋相簿：新路由 `/beans/new/photo`，豆袋形四角框 210×290，`getUserMedia` 沿用 `camera-capture-service`，相簿用 file input。
- [ ] 去背模組：瀏覽器端 MediaPipe（Apache 2.0），框中心當提示點；模型第一次用才下載並快取；失敗或不支援就存原圖。**不可用 AGPL 套件。** 單元測試：輸入圖 → 透明 PNG。
- [ ] 存檔＋收藏牆：去背 PNG（長邊 1024）＋原圖 JPEG（長邊 1600）；沒登入存瀏覽器、登入後同步（沿用媒體存放規則）。收藏牆新豆袋落下動畫 0.9s、「剛加入」、提示 2 秒。
- [ ] 接現有 `beans/new` 表單，上方加縮圖區；「從包裝讀到」先不做。
- [ ] 截圖 5 個狀態 390×844 → `docs/collab/qa-2026-11/bean-photo/`。

## 不要改
`types.ts`、`local-brew-schema.ts`、雲端 mapper（主人是 feat/grind-schema）。豆子要加照片欄位 → 寫在下面。

## 需要主人分支改
- feat/grind-schema：Bean 加 `photo?: { cutoutKey: string; originalKey: string; hasCutout: boolean }`（本機與雲端）。
