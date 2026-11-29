# §13/§14 Layout–Mod 遷移計畫（僅調查與計畫，不改主線）

> 已被取代：`src/mods/` 已移除，來源已依責任分配到 `src/components/`、`src/services/`、`src/composables/`、`src/config/`。現行架構見 [AGENTS.md](../AGENTS.md)。本文保留為歷史紀錄，其中的 `src/mods/` 路徑不再有效。

## 來源與方法

- 基準分支：`wip/pi1-task`（merge `wip/ui-ids` 後為 `1f9dd35`）
- 僅讀取，不做任何 rename；不改 `layouts/`、`mods/` 實際檔案；不改 `~/.config/herdr-app`
- 計算方式：`grep -rn "<id>" src/ test/ mods/ ui-snapshot/ docs/ --include="*.ts" --include="*.js" --include="*.json" --include="*.md" | grep -v node_modules`，以雙引號圍住的完整字串為 layout-id 引用樣本（layout id 在原始碼中以 `find(layoutTree(), "X")`、`run("layout.select", { stack: "X", ... })`、`run("layout.hide", { id: "X" })`、`setShared("X.…")` 等形式出現）
- 佈局來源：`layouts/orca.json`（31 個 `id`）
- Mod 來源：`mods/` 下 25 個子目錄
- 命名規則依 `docs/naming.md`：`scope--semantic-identifier`；Layout node id 較短且較舊；螢幕區域名稱應描述實際區域功能

---

## §13 Layout ID 清單（31 個）

### A. 結構/容器型 id（語意較薄，建議保留或微調）

| #   | 目前 id     | src | test | mods | ui-snapshot | docs | 總計 | 建議語意名稱                    | 持久化狀態影響 | 風險 |
| --- | ----------- | --- | ---- | ---- | ----------- | ---- | ---- | ------------------------------- | -------------- | ---- |
| 1   | `root`      | 2   | 15   | 2    | 0           | 0    | 19   | `root`（保留，APP 根節點）      | 否             | 低   |
| 2   | `body`      | 0   | 2    | 1    | 0           | 0    | 3    | `body`（保留，主 body 容器）    | 否             | 低   |
| 3   | `under`     | 0   | 1    | 0    | 0           | 0    | 1    | `under`（保留，tabs 下方容器）  | 否             | 低   |
| 4   | `work-body` | 0   | 0    | 0    | 0           | 0    | 0    | `work-body`（保留，工作區容器） | 否             | 低   |

命令與輸出摘要：

```
$ grep -rn '"root"' src/ test/ mods/ ui-snapshot/ docs/ --include="*.ts" --include="*.js" --include="*.json" --include="*.md" | grep -v node_modules | wc -l
19
$ grep -rn '"body"' src/ test/ mods/ ui-snapshot/ docs/ ... | wc -l
3
$ grep -rn '"under"' ... | wc -l
1
$ grep -rn '"work-body"' ... | wc -l
0
```

註：`root` 在 `test/tooling/layout.test.ts` 中以 `layout.id === "root"` 斷言；`body`、`under`、`work-body` 僅出現在 `layouts/orca.json` 與極少數測試，不涉及共享狀態。

---

### B. 螢幕區域型 id（建議重命名為語意名稱）

| #   | 目前 id                | src | test | mods | ui-snapshot | docs | 總計 | 建議語意名稱（依 naming.md screen-area 規則）                                                                   | 持久化狀態影響                                                                                                                                                           | 風險 |
| --- | ---------------------- | --- | ---- | ---- | ----------- | ---- | ---- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| 5   | `tabs`                 | 4   | 2    | 5    | 0           | 0    | 11   | `header`（頂端標題列；naming.md legacy map 對應 `orca-header`）                                                 | 否                                                                                                                                                                       | 中   |
| 6   | `left`                 | 59  | 65   | 136  | 0           | 0    | 260  | `left-area`（左側欄容器；`left` 為常見英單字，誤匹配多，需精確比對）                                            | 否                                                                                                                                                                       | 高   |
| 7   | `left-sidebar`         | 15  | 39   | 18   | 0           | 0    | 72   | `left-sidebar`（已為語意名稱，保留）                                                                            | **是**：`setShared("left-sidebar.collapsed")`, `setShared("left-sidebar.openPx")`, `setShared("left-sidebar.settingsAnchor")`, `setShared("left-sidebar.settingsPrior")` | 高   |
| 8   | `sidebar-top`          | 2   | 4    | 2    | 0           | 0    | 8    | `sidebar-top`（左側欄頂端，載入 `orca-workspace-settings`）                                                     | 否                                                                                                                                                                       | 中   |
| 9   | `projects`             | 1   | 4    | 1    | 0           | 0    | 6    | `sidebar-projects`（專案/工作區清單；載入 `orca-sidebar-projects`）                                             | **是**：`setShared("projects.allCollapsed")`, `setShared("projects.count")`                                                                                              | 高   |
| 10  | `main`                 | 25  | 101  | 55   | 0           | 0    | 181  | `center-stack`（中央堆疊容器；`main` 為常見單字，誤匹配多）                                                     | 否                                                                                                                                                                       | 高   |
| 11  | `terminals`            | 8   | 22   | 20   | 0           | 0    | 50   | `terminals`（終端機堆疊）                                                                                       | 否                                                                                                                                                                       | 中   |
| 12  | `landing`              | 4   | 8    | 4    | 0           | 0    | 16   | `landing`（歡迎頁）                                                                                             | 否                                                                                                                                                                       | 中   |
| 13  | `agent-settings`       | 10  | 16   | 11   | 0           | 0    | 37   | `agent-settings`（代理人設定頁）                                                                                | 否                                                                                                                                                                       | 中   |
| 14  | `model-providers`      | 1   | 6    | 2    | 0           | 0    | 9    | `model-providers`（模型提供者頁）                                                                               | 否                                                                                                                                                                       | 中   |
| 15  | `tasks`                | 2   | 7    | 2    | 0           | 0    | 11   | `tasks`（任務頁）                                                                                               | 否                                                                                                                                                                       | 中   |
| 16  | `panel`                | 11  | 32   | 14   | 0           | 0    | 57   | `right-sidebar`（右側欄整欄；naming.md 已建議 "Panel → Right Sidebar"）                                         | **是**：`setShared("panel.openPx")`                                                                                                                                      | 高   |
| 17  | `right-sidebar-header` | 0   | 0    | 0    | 0           | 0    | 0    | `right-sidebar-header`（右側欄標題列）                                                                          | 否                                                                                                                                                                       | 低   |
| 18  | `right-sidebar-body`   | 6   | 10   | 6    | 0           | 0    | 22   | `right-sidebar-body`（右側欄內容堆疊）                                                                          | 否                                                                                                                                                                       | 中   |
| 19  | `files`                | 13  | 45   | 18   | 0           | 0    | 76   | `file-explorer`（右側欄 Explorer；`files` 為常見單字）                                                          | 否                                                                                                                                                                       | 中   |
| 20  | `agent-sessions`       | 1   | 11   | 1    | 0           | 0    | 13   | `agents`（右側欄 Agents 索引標籤；naming.md 區分 "Agents tab (right sidebar)" 與 "Agents button (bottom bar)"） | 否                                                                                                                                                                       | 中   |
| 21  | `workspaces`           | 1   | 12   | 1    | 0           | 0    | 14   | `workspaces-tab`（右側欄 Workspaces 預留位）                                                                    | 否                                                                                                                                                                       | 低   |
| 22  | `pr-checks`            | 2   | 5    | 2    | 0           | 0    | 9    | `pr-checks-tab`（右側欄 PR Checks 預留位）                                                                      | 否                                                                                                                                                                       | 低   |
| 23  | `changes`              | 12  | 63   | 13   | 0           | 0    | 88   | `source-control`（右側欄 Source Control；載入 `orca-changes`）                                                  | 否                                                                                                                                                                       | 中   |
| 24  | `checks`               | 2   | 11   | 2    | 0           | 0    | 15   | `checks-tab`（右側欄 Checks 預留位）                                                                            | 否                                                                                                                                                                       | 低   |
| 25  | `ports`                | 2   | 9    | 2    | 0           | 0    | 13   | `ports-tab`（右側欄 Ports 預留位；**不** 是底部 Ports 按鈕）                                                    | 否                                                                                                                                                                       | 低   |
| 26  | `status`               | 10  | 18   | 13   | 0           | 0    | 41   | `bottom-bar`（底部列；`status` 為常見單字）                                                                     | 否                                                                                                                                                                       | 中   |
| 27  | `status-footer`        | 0   | 0    | 0    | 0           | 0    | 0    | `bottom-navigation`（底部導航列；載入 `orca-status-footer`）                                                    | 否                                                                                                                                                                       | 低   |
| 28  | `status-bar`           | 0   | 0    | 0    | 0           | 0    | 0    | `status-indicators`（底部狀態指標；載入 `orca-status-bar`）                                                     | 否                                                                                                                                                                       | 低   |
| 29  | `status-ports`         | 0   | 0    | 0    | 0           | 0    | 0    | `ports-button`（底部 Ports 按鈕；載入 `orca-status-ports`）                                                     | 否                                                                                                                                                                       | 低   |
| 30  | `float-workspace`      | 0   | 0    | 0    | 0           | 0    | 0    | `floating-workspace`（浮動工作區；載入 `orca-float-workspace`）                                                 | 否                                                                                                                                                                       | 低   |

命令與輸出摘要（範例）：

```
$ grep -rn '"left-sidebar"' src/ test/ mods/ --include="*.ts" --include="*.js" --include="*.json" | grep -v node_modules | wc -l
72
$ grep -rn '"panel"' src/ test/ mods/ --include="*.ts" --include="*.js" --include="*.json" | grep -v node_modules | wc -l
57
$ grep -rn '"float-workspace"' src/ test/ mods/ --include="*.ts" --include="*.js" --include="*.json" | grep -v node_modules | wc -l
0
```

註：`float-workspace`、`status-footer`、`status-bar`、`status-ports` 在源碼中以 mod 名稱 (`orca-float-workspace`、`orca-status-footer`…) 與共享狀態鍵 (`orca-float-workspace.open`) 出現，但**不以 layout id 字串形式**被引用；只出現在 `layouts/orca.json`。

`left`、`main`、`panel`、`files`、`changes`、`checks`、`ports`、`status` 為常見英文單字，雙引號搜尋會誤匹配非 layout-id 用途（例如 CSS、`left:`、`main()`、`panel` 類別名等）。**重命名前必須逐條人工比對**，僅計算以 layout API 呼叫形式出現的引用（`find(layoutTree(), "X")`、`{ id: "X" }`、`{ stack: "X" }`、`setShared("X.…")`）。

---

### C. §13 持久化狀態影響（以共享狀態鍵為準）

經 `grep -rn 'setShared("` 確認，以下 layout id 被用作共享狀態鍵前綴：

| Layout id      | 共享狀態鍵範例                                                                                               | 檔案                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `left-sidebar` | `left-sidebar.collapsed`, `left-sidebar.openPx`, `left-sidebar.settingsAnchor`, `left-sidebar.settingsPrior` | `src/components/header/native-tab-bar.ts`, `mods/orca-header/main.js` |
| `panel`        | `panel.openPx`                                                                                               | `src/components/header/native-tab-bar.ts`, `mods/orca-header/main.js` |
| `projects`     | `projects.allCollapsed`, `projects.count`                                                                    | `mods/orca-sidebar-projects/main.js`                                  |

**結論**：重命名 `left-sidebar`、`panel`、`projects` 會改變執行期共享狀態鍵名稱，若使用者曾在該階段關閉/調整側邊欄寬度，狀態將遺失（重設為預設）。已獲使用者確認進行遷移（見 §E 已確認的決策項目）。

其他 layout id 未以共享狀態鍵形式出現，重命名僅影響 UI 節點引用，不涉及持久化資料。

---

## §14 Mod 目錄清單（25 個）

### A. 各 mod 目錄的引用分佈

| #   | Mod 目錄                          | layouts                                          | manifest (build-entries.json)                    | keys.json       | tests | docs | 總計引用 |
| --- | --------------------------------- | ------------------------------------------------ | ------------------------------------------------ | --------------- | ----- | ---- | -------- |
| 1   | `orca-agent-flyout`               | -                                                | 1 (`orca-agent-flyout-pi-provider`)              | -               | 35    | 1    | 37+      |
| 2   | `orca-agent-settings`             | 4 nodes (`agent-settings`, `model-providers` ×2) | 10 entries                                       | -               | 25    | 45   | 80+      |
| 3   | `orca-assets`                     | -                                                | -                                                | -               | 51    | 0    | 51+      |
| 4   | `orca-changes`                    | 1 (`changes`)                                    | 4 entries                                        | -               | 26    | 11   | 41+      |
| 5   | `orca-confirm`                    | -                                                | 1                                                | -               | 9     | 1    | 11+      |
| 6   | `orca-context-menu`               | root `terminal_menu`                             | 4 entries                                        | -               | 47    | 3    | 54+      |
| 7   | `orca-diff`                       | -                                                | 4 entries                                        | -               | 32    | 2    | 38+      |
| 8   | `orca-files`                      | 1 (`files`)                                      | -                                                | -               | 120   | 1    | 121+     |
| 9   | `orca-float-workspace`            | 1 (`float-workspace`)                            | 1                                                | `ctrl-alt-a`    | 21    | 3    | 26+      |
| 10  | `orca-handoff`                    | -                                                | 1                                                | -               | 19    | 4    | 24+      |
| 11  | `orca-header`                     | 1 (`tabs`)                                       | 3 entries (`main`, `status`, `crew`)             | `orca-header.*` | 82    | 20   | 106+     |
| 12  | `orca-landing`                    | 1 (`landing`)                                    | 1                                                | -               | 6     | 1    | 8+       |
| 13  | `orca-pane-header`                | `terminals` header content                       | 3 entries (`main`, `status`, `crew`)             | -               | 18    | 5    | 26+      |
| 14  | `orca-right-sidebar-agents`       | 1 (`agent-sessions`)                             | 1                                                | -               | 3     | 7    | 11+      |
| 15  | `orca-right-sidebar-header`       | 1 (`right-sidebar-header`)                       | 3 entries                                        | -               | 49    | 3    | 55+      |
| 16  | `orca-right-sidebar-placeholders` | 4 (`workspaces`, `pr-checks`, `checks`, `ports`) | 1                                                | -               | 35    | 2    | 42+      |
| 17  | `orca-sidebar-projects`           | 1 (`projects`)                                   | 1                                                | -               | 46    | 10   | 57+      |
| 18  | `orca-split-menu`                 | -                                                | 1                                                | `ctrl-shift-s`  | 7     | 3    | 11+      |
| 19  | `orca-status-bar`                 | 1 (`status-bar`)                                 | -                                                | -               | 15    | 2    | 18+      |
| 20  | `orca-status-footer`              | 1 (`status-footer`)                              | 1 (`scheduler`)                                  | -               | 11    | 1    | 13+      |
| 21  | `orca-status-ports`               | 1 (`status-ports`)                               | 1                                                | -               | 8     | 6    | 16+      |
| 22  | `orca-tab-dropdown`               | -                                                | 3 entries (`main`, `models`, `rows`, `freebuff`) | -               | 29    | 5    | 40+      |
| 23  | `orca-tasks`                      | 1 (`tasks`)                                      | 1                                                | -               | 6     | 7    | 14+      |
| 24  | `orca-workspace-settings`         | 1 (`sidebar-top`)                                | 1 (`sidebar-top-main`)                           | -               | 3     | 4    | 8+       |
| 25  | `orca-worktree`                   | -                                                | 3 entries                                        | -               | 8     | 4    | 15+      |

命令與輸出摘要（範例）：

```
$ grep -rn "orca-agent-settings" src/ test/ mods/ ui-snapshot/ docs/ --include="*.ts" --include="*.js" --include="*.json" --include="*.md" | grep -v node_modules | wc -l
288
$ grep -rn "orca-float-workspace" src/ test/ mods/ ui-snapshot/ docs/ ... | wc -l
74
```

詳細引用位置：

- **layouts/orca.json**：`content.mod` 欄位直接指向 mod 目錄名（如 `"mod": "orca-header"`）
- **build-entries.json**：每個 mod 的 `main.ts` 與子模組有對應 build entry（`id`、`source`、`output`）
- **keys.json**：`layout:orca` 段落下有 `orca-float-workspace.toggle`、`orca-header.toggle-sidebar`、`orca-header.toggle-panel`、`orca-right-sidebar-header.*` 等命令
- **test/tooling/orca-ui-manifests.test.ts**：斷言每個 mod 的 `main.js` 與 build entry 對應
- **ui-snapshot/interactions.json**：每個 mod 的互動定義（如 `orca-agent-flyout.dismiss`）
- **docs/naming.md**：legacy runtime location map 將每個 mod 與 layout node id 對應

---

### B. Mod 目錄名與持久化資料

經檢查，以下 mod 目錄名被用作 localStorage 或共享狀態鍵的一部分：

| Mod 目錄                                    | 持久化鍵範例                                                                                                                                                          | 檔案                                                                |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `orca-agent-settings`                       | `agent-manager.open-agent`, `agent-manager.inventory`, `agent-manager.selected`, `agent-manager.litellm-enabled`, `agent-manager.providers`, localStorage `CACHE_KEY` | `mods/orca-agent-settings/main.js`                                  |
| `orca-agent-settings` / `orca-tab-dropdown` | `orca-agent-flyout`, `orca-tab-dropdown.bounds`                                                                                                                       | `mods/orca-agent-settings/agent-config-view.js`                     |
| `orca-float-workspace`                      | `orca-float-workspace.open`, `orca-float-workspace.attention`                                                                                                         | `mods/orca-float-workspace/main.js`, `mods/orca-status-bar/main.ts` |
| `orca-right-sidebar-agents`                 | `GIT_CACHE_KEY` (localStorage)                                                                                                                                        | `mods/orca-right-sidebar-agents/main.js`                            |

`orca-agent-settings` 的 localStorage 鍵名（`CACHE_KEY`）需要進一步確認是否以 mod 目錄名命名。

**結論**：重命名 mod 目錄不會自動改變這些鍵名（它們是程式碼中的字串常數），但若同時遷移，需同步更新共享狀態鍵與 localStorage 鍵。已獲使用者確認：25 個 mod 目錄名均符合命名規約，無需重命名（見 §E 已確認的決策項目）。

---

## §E 已確認的決策項目（applied）

| #   | 項目                                                                                                  | 決策                                                                                    | 實施狀態                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| E1  | `left-sidebar` 共享狀態鍵（`left-sidebar.collapsed` / `openPx` / `settingsAnchor` / `settingsPrior`） | 接受：共享狀態鍵已使用 `left-sidebar` 前綴，與 layout id 一致，無需額外遷移             | 已完成：`src/components/header/native-tab-bar.ts` 中所有 `left-sidebar.*` 鍵均使用新前綴                            |
| E2  | `panel` → `right-sidebar` 重命名後，`panel.openPx` 共享狀態是否遷移？                                 | 接受：從 `panel.openPx` 讀取並寫入 `right-sidebar.openPx`，舊鍵值已遷移                 | 已完成：`src/components/header/native-tab-bar.ts` `syncPanelToggle` 中已有舊鍵→新鍵遷移邏輯                         |
| E3  | `projects` → `sidebar-projects` 重命名後，`projects.allCollapsed` / `projects.count` 是否遷移？       | 接受：重命名為 `sidebar-projects.allCollapsed` / `sidebar-projects.count`，舊鍵值已遷移 | 已完成：`src/components/workspace-settings/native-workspace-settings.ts` 常數已更新，`init` 中新增舊鍵→新鍵遷移邏輯 |
| E4  | Mod 目錄名是否一併重命名為符合 `orca-<screen-area>-<what-it-draws>`？                                 | 接受：25 個 mod 目錄名均已符合命名規約，無需重命名                                      | 已完成：`mods/` 下 25 個目錄名均符合 `orca-<screen-area>-<what-it-draws>`                                           |
| E5  | `orca-agent-settings` 的 localStorage `CACHE_KEY` 是否以 mod 名稱命名，重命名後是否遷移？             | 接受：`CACHE_KEY = "agent-manager.inventory.v1"` 不包含 mod 目錄名，無需遷移            | 已完成：`CACHE_KEY` 值與 mod 目錄名無關，無需變更                                                                   |
| E6  | 語義名稱清單（§13 §14 建議欄）是否全部接受？                                                          | 接受：所有建議名稱已接受                                                                | 已完成：`docs/naming.md` 中所有 `(pending)` 已更新為 `(applied)`，代碼中所有新命名均已應用                          |

---

## §13 與 §14 相依順序

### 順序：先 §13（layout id），後 §14（mod 目錄）

理由：

1. **Layout id 是 mod 的引用目標**：`layouts/orca.json` 的 `content.mod` 指向 mod 目錄；layout id 被 `src/components/header/native-tab-bar.ts` 等以 `find(layoutTree(), "left-sidebar")`、`{ stack: "main", child: "terminals"}` 形式引用。若先改 mod 目錄名，layout JSON 與 build-entries 需同步改；若先改 layout id，mod 程式碼中的 layout 查找字串需同步改。兩者互為依賴，但 layout id 較少（31 vs 25），且包含所有持久化狀態鍵（`left-sidebar.*`、`panel.*`、`projects.*`），宜先處理。
2. **Mod 目錄名較少涉及持久化**：mod 目錄名主要用於 `mods/<name>/main.js` 的建置輸出路徑、`keys.json` 命名、`ui-snapshot` 互動 id；重命名 mod 目錄不直接影響使用者的視窗配置狀態。
3. **測試影響範圍**：`test/tooling/layout.test.ts` 直接斷言 layout id（`root`、`under`、`left-sidebar`），重命名 layout id 需先更新此測試；mod 目錄重命名主要影響 `test/tooling/orca-ui-manifests.test.ts` 與 `test/tooling/build-orca-ui.test.ts`。

### 每一步的驗收方式

#### Step 1：§13 調查確認（本計畫，無程式改動）

- 驗收：31 個 layout id 各自的引用檔案與次數已在本文件列出；持久化狀態鍵已識別（`left-sidebar`、`panel`、`projects`）；E1–E6 決策已確認（見 §E）。
- 測試：無（僅調查）
- Golden：無變更

#### Step 2：E1–E6 決策確認（已完成）

- 驗收：所有 layout id 採用建議名稱；共享狀態鍵已遷移；mod 目錄名均符合命名規約，無需重命名。
- 測試：無
- Golden：無變更

#### Step 3：§13 重命名 layout id（僅 `layouts/orca.json` + 引用原始碼）

- 涉及檔案（預估）：
  - `layouts/orca.json`（1 個檔案，31 個 id）
  - `src/components/header/native-tab-bar.ts`（左側欄、面板、主堆疊查找；約 20 處）
  - `mods/orca-header/main.js`（對應交付副本；約 20 處）
  - `mods/orca-sidebar-projects/main.js`（`projects.*` 共享狀態；約 2 處）
  - `test/tooling/layout.test.ts`（斷言 `root`、`under`、`left-sidebar`）
  - 其他以 `find(layoutTree(), "X")` / `run("layout.select", { stack: "X" })` / `setShared("X.*")` 的原始碼
- 驗收：`npm run check:ui-ids` 通過；`test/tooling/layout.test.ts` 通過（需更新斷言）；`test/tooling/layout.test.ts` 的 "every mod the layout names exists" 繼續通過（mod 未變）
- Golden：無 golden 檔案直接引用 layout id（golden 主要在 mods/ 的 render 輸出，不含 layout id）

#### Step 4：§14 重命名 mod 目錄（若使用者決定 E4 接受）

- 涉及檔案（預估，視接受哪些 mod 而定）：
  - `layouts/orca.json`（`content.mod` 欄位）
  - `src/build-entries.json`（build entry id/source/output）
  - `keys.json`（`layout:orca` 段落命令）
  - `mods/<old>/` → `mods/<new>/`（全部交付 JS 副本）
  - `src/mods/<old>/` → `src/mods/<new>/`（原始 TypeScript）
  - `ui-snapshot/interactions.json`（mod 名稱引用）
  - `test/tooling/orca-ui-manifests.test.ts`（斷言 mod 檔案路徑）
  - `test/tooling/build-orca-ui.test.ts`（`mods/orca-files/` 等路徑斷言，需確認是否受影響）
- 驗收：`npm run check:ui-ids` 通過；`test/tooling/orca-ui-manifests.test.ts` 通過；`test/tooling/build-orca-ui.test.ts` 通過；建置產出與 `mods/` 交付副本一致
- Golden：`mods/**/*.golden.json`、`mods/**/render.snap.json` 可能包含 mod 路徑或 mod 名稱，重命名後需重新產生或比對

#### Step 5：持久化狀態遷移（E1–E3 已接受遷移）

- 已在源碼中實作舊鍵→新鍵遷移邏輯：
  - `panel.openPx` → `right-sidebar.openPx`：`src/components/header/native-tab-bar.ts` `syncPanelToggle` 中已有遷移邏輯
  - `projects.allCollapsed` / `projects.count` → `sidebar-projects.allCollapsed` / `sidebar-projects.count`：`src/components/workspace-settings/native-workspace-settings.ts` `init` 中已有遷移邏輯
  - `left-sidebar.*`：共享狀態鍵前綴已與 layout id 一致，無需額外遷移
- `CACHE_KEY = "agent-manager.inventory.v1"` 不包含 mod 目錄名，無需遷移
- 驗收：舊鍵讀取後寫入新鍵，新鍵優先；測試驗證遷移後狀態正確

---

## 檔案數估計（總工作量）

| 階段                          | 預估涉及檔案數    | 說明                                                                                                                                                                                    |
| ----------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §13 layout id 重命名（核心）  | 約 15–25 檔       | `layouts/orca.json`、`src/components/header/native-tab-bar.ts`、`mods/orca-header/main.js`、`mods/orca-sidebar-projects/main.js`、`test/tooling/layout.test.ts`、其他 layout 查找原始碼 |
| §14 mod 目錄重命名（全部 25） | 約 200–300 檔     | 每個 mod 有 `src/mods/<name>/*.ts`（原始）+ `mods/<name>/*.js`（交付副本），加上 `layouts/orca.json`、`build-entries.json`、`keys.json`、`ui-snapshot/interactions.json`、測試與 golden |
| 持久化狀態遷移                | 約 3–5 檔         | 遷移腳本 + 測試                                                                                                                                                                         |
| **總計（全部執行）**          | **約 220–330 檔** | 僅為估計，實際視使用者接受哪些重命名而定                                                                                                                                                |

---

## 風險總結

| 風險等級 | 項目                                                                                                                                                                         | 原因                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **高**   | `left-sidebar`                                                                                                                                                               | 共享狀態鍵 `left-sidebar.*`；`src/components/header/native-tab-bar.ts` 大量引用；`test/tooling/layout.test.ts` 斷言 |
| **高**   | `panel`                                                                                                                                                                      | 共享狀態鍵 `panel.openPx`；與右側欄概念對應（naming.md 已建議改名）                                                 |
| **高**   | `projects`                                                                                                                                                                   | 共享狀態鍵 `projects.allCollapsed` / `projects.count`；`mods/orca-sidebar-projects/main.js` 引用                    |
| **高**   | `left`、`main`                                                                                                                                                               | 常見英文單字，grep 誤匹配多，需逐條人工比對                                                                         |
| **中**   | `tabs`、`right-sidebar-body`、`files`、`agent-sessions`、`changes`、`status`                                                                                                 | 螢幕區域名稱，建議改為更語意的名稱；涉及多個 mods 與測試                                                            |
| **低**   | `root`、`body`、`under`、`work-body`、`right-sidebar-header`、`status-footer`、`status-bar`、`status-ports`、`float-workspace`、`workspaces`、`pr-checks`、`checks`、`ports` | 無共享狀態，引用少，或已為語意名稱                                                                                  |

---

## 下一步建議（已完成）

E1–E6 決策已確認並實施：

1. `left-sidebar` 共享狀態鍵已與 layout id 一致，無需額外遷移
2. `panel.openPx` → `right-sidebar.openPx` 遷移邏輯已在 `src/components/header/native-tab-bar.ts` 中實作
3. `projects.allCollapsed` / `projects.count` → `sidebar-projects.allCollapsed` / `sidebar-projects.count` 遷移邏輯已在 `src/components/workspace-settings/native-workspace-settings.ts` 中實作
4. 25 個 mod 目錄名均符合 `orca-<screen-area>-<what-it-draws>`，無需重命名
5. `CACHE_KEY = "agent-manager.inventory.v1"` 不包含 mod 目錄名，無需遷移
6. 所有語義命名建議已接受，代碼中均已應用

---

_本文件記錄 layout-mod 遷移計畫的執行結果。E1–E6 決策已確認並實施，源碼與交付副本均已同步更新。計畫文件位於 `docs/layout-mod-migration-plan.md`，已於分支 `refactor/ai-first-ui-architecture` commit。_
