# 並行分支規則（2026-11-25 起，yiyi 同意全部並行）

總表：Claude Doc「CupMaster 現況盤點與多分支計畫」→「並行分工（第二版）」。

- 所有分支從 `feature/camera-brew-runtime` 切出，**一條分支一個 git worktree、一個 Codex（或 Claude Code）任務**。
- 每條分支的工單和進度只寫在自己的 `docs/collab/branches/<分支名>.md`。任務太長就 `/compact`，或開新任務讀這個檔接著做。
- `claude-to-codex.md`／`codex-to-claude.md` 只寫一行索引（「X 分支完成，見 branches/x.md」），不再把整段內容追加進去。
- **檔案主人**（別的分支要改這些檔 → 寫進自己的 branches 檔「需要主人分支改」，等主人合回後 rebase 再做）：
  - `src/domain/types.ts`、`src/data/local-brew-schema.ts`、`src/domain/cloud-migration.ts`、`src/infrastructure/cloud/*` mapper → `feat/grind-schema`
  - `src/components/guided-brew-v1.tsx`、`live-brew-*`、`pour-path-*` → `feat/live-brew-v2`
  - `globals.css`、`brew-sheet-copy.ts` → 只照 Claude 工單指定的段落改
- **合回整合分支的順序**：`feat/grind-schema` 最先 → `feat/live-brew-v2`／`feat/cup-review`／`feat/bean-photo-cutout` 誰好誰先 → `feat/grind-edit-settings`。合回前通知 Claude review；別的分支接著 `git rebase feature/camera-brew-runtime`。
- 每條分支完成前：lint、typecheck、test、build 全過，並附 390×844 截圖到 `docs/collab/qa-2026-11/<分支名>/`。
- 不合 main、不部署、不動遠端資料庫，除非 yiyi 明確說好。`next.config.ts` 的 `allowedDevOrigins` 不進 repo。
