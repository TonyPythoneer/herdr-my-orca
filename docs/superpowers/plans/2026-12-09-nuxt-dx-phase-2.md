# Nuxt 等級 DX 第 2 階段實作計畫：Nuxt UI 風格元件與 DevTools 元件透視

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 依照 Nuxt UI 整理樣式和資料管理。樣式部分採用 issue #90 的 `*.styles.ts` 樣式表，分成主題 token、`app.config`、元件樣式、實例 `ui` 四層，並在 build 時降成 GPUI 方法鏈。元件改成 Nuxt UI 的用法：用語意化的 `color`、`variant`、`size`，透過 `app.config` 和 `ui` prop 定製，資料用 `items` 傳入，自訂內容用 slots，雙向綁定用 `value` 加 `onUpdateValue`。同時讓 DevTools 能檢視每個元件收到的資料。

**Architecture:** 新增型別化的樣式合約（`defineStyles`、`resolveStyles`、`applyStyle`）、一份 `src/ui/app.config.ts`，以及把靜態樣式降成方法鏈的編譯步驟。資料管理新增 `defineModel`、`defineForm`、`defineState`。元件一律明確 import。每個元件一次改寫到位，所有呼叫處用 codemod 遷移，舊 API 不保留。遷移時先把現有的每一種視覺組合都對應成 variant 或 `ui` 覆寫，所以 render 等價閘門的差異是零。視覺上的整併另外列成一個任務，並事先宣告會產生的差異，由 owner 決定。

**Tech Stack:** TypeScript、TSX、native JSX 編譯器、Vitest、現有的 debug 檢查器（`src/vite-plus/inject`）。

**Spec:** `docs/superpowers/specs/2026-12-09-nuxt-grade-dx-design.md`（4.8、4.9、4.10 節）

**前置條件：** 第 1 階段全部完成（`check:render-equivalence`、`withProp`、`$theme`）。元件一律明確 import，不做自動匯入（owner 2026-12-10 決定）。

## 進度與交接（給接手的執行者）

**位置和狀態：** worktree `/Users/tonyyang/git/herdr-my-orca-nuxt-dx`，分支 `docs/nuxt-dx`。最後一個全綠的 commit 是 `65513db5`（`vp check` 通過，368 個測試檔、5478 個測試全過）。目前的 `HEAD` 是紅的，因為 Task 11 的半成品已經合併進來，細節在 Task 11。

| Task | 狀態 | commit |
| --- | --- | --- |
| 1 盤點 | 完成 | 盤點檔 `docs/superpowers/plans/2026-12-09-component-inventory.md`（沒有被 git 追蹤） |
| 2 樣式合約 | 完成 | `e2472406` |
| 3 style 降級 | 完成 | `ec8ebd57` |
| 4 `OButton` | 完成 | `d35ad5ac` |
| 5 `OSwitch` | 完成 | `d2e57d0f` |
| 6 Header 樣式 | 完成 | `4bbd026f` |
| 7 `ODropdownMenu`、`OSelectMenu` | 完成 | `3be5ab9d`，加上 `dde17c71`（改名後，舊名稱的 grep 是 0 筆） |
| 8 `defineModel` | 完成 | `39a53dd5` |
| 9 `defineForm` | 完成 | `c775b1a1` |
| 10 `defineState` | 完成 | `faaf9b6d` |
| 11 移除 `t` | 完成 | `8d48d8b1`（`vp check` 0 錯誤 0 警告；368 檔、5478 測試全過，與合併前相同；`check:render-equivalence --base 65513db5` 0 筆差異） |
| 12 DevTools 透視 | 完成；Step 7 手動驗收由 owner 明確略過（需要 computer use） | `134c7b69` |
| 13 視覺整併 | 完成 | `51ff668a`（提案 4）、`4fb49e4f`（提案 5）；owner 只核准這兩項，其餘略過；差異見盤點檔 |
| 14 prune-dead | 完成 | `ae3647ba`；實際縮減 0.08%，報告在盤點檔 |
| 15 prune-complexity | 完成 | `728c6542`、`af104a3e`；轉型 26 → 6，報告在盤點檔 |
| 16 收尾驗證 | 完成 | 全部檢查通過；PR 描述素材在盤點檔，沒有開 PR |
| 17 測試瘦身 | owner 選 (A) 不做 | 盤點檔有分析 |
| 18 加速 | 完成，沒有改程式碼；Step 3 實機量測由 owner 明確略過（需要 computer use） | 報告在盤點檔，起點 HEAD `c698387d`，沒有 commit |

這張表是依 `git log` 整理的，我只確認 commit 存在，沒有逐步重跑 Task 1–10 的每個步驟。Task 1–10 的勾選框沒有更新（第 1 階段的計畫也沒勾），以這張表和 `git log` 為準，**不要重做 Task 1–10**。

**順序：** 11 → 12 → 13 → 14 → 15 → 16，Task 16 結束第 2 階段；17、18 是選配。

**規則：**

1. 先讀 `AGENTS.md`。所有檢查都用 `node_modules/.bin/vp`，不用全域的 `vp`。
2. 不 push、不開 PR。遠端的 `origin/wip/task11-theme-migration` 還在，要不要刪由 owner 決定，不要自己刪。
3. `docs/superpowers` 在 `.gitignore` 裡，但計畫檔是被追蹤的。改計畫之後要用 `git add -f <檔案>`；一般的 `git add` 會因為路徑被忽略回傳非 0，放在 `&&` 串中間會讓後面的 commit 被跳過。
4. 這個 worktree 可能有別的 agent 同時在用（有一個 `freebuff` 程序常駐）。每次 commit 前執行 `git status` 和 `git log -1`，跟預期不一樣就停下來回報。
5. 做不完要中斷時，用 `wip:` 開頭的 commit 保存，訊息寫明剩下的錯誤數，不要留未 commit 的變更。
6. Task 14、15、18 用的 skill 都只能手動啟動，各任務裡有寫死範圍的啟動指令；沒有 skill 機制的話，讀 `~/.claude/skills/_sorrycc-skills__skills__<名稱>/SKILL.md`，把那句指令當成任務說明照做。
7. 任務報告（Task 14、15、17、18）寫進本機的盤點檔和 PR 描述，盤點檔不在 git 裡。
8. `docs/superpowers/plans/2026-12-09-nuxt-dx-phase-2 copy.md` 是多餘的舊副本（沒有被 git 追蹤）。不要改它，也不要照它做；要不要刪由 owner 決定。

**只有這幾種情況可以停下來問 owner：**

- Task 13 Step 3 和 Task 17 Step 2：兩個一起在同一則訊息裡問，之後 Task 14–18 就不用再停。
- Task 18 的改法需要改公開 API、ID、persisted key，或需要新依賴。
- 任何 push、刪遠端分支、刪資料這類不可逆的操作。
- Task 12 Step 7 的手動驗收做不到時，照實寫「未驗證」，不能勾選為通過，也不用停下來等。

**不在本計畫內：** 把 ui-id 改成自動產生。設計文件第 277 行把「不改用路徑或名稱自動產生 ID」列為非目標，AGENTS.md 也要求 ID 是明確的常數；要做的話，要先由 owner 修改設計文件和 AGENTS.md，另開一個階段。

## Global Constraints

- 沿用第 1 階段的 Global Constraints。
- 每個互動元件和每一筆 `items` 都必須有明確且穩定的 `id` 和 `label`，型別要強制。ID 的常數和動態前綴維持放在 `src/config/definitions/ui-ids`。
- 事件順序、`stop_propagation`、鍵盤操作、取消和清理行為都不變。`onSelect` 和 `on_click` 收到的參數和現在相同。
- 元件不能 import host 讀取 API。只能用 `$theme` 巨集，它展開後在 render 時呼叫 `theme()`。
- 原生 tag 不能用 spread。樣式只能透過 `style={…}` 套用，形式限於 Task 3 支援的那幾種；刻意的動態樣式必須寫成 `dynamic(…)`。
- 樣式檔 `*.styles.ts` 跟它的元件或畫面放在同一個資料夾，只能 import `@/config/ui-settings/**` 和 `@/ui/runtime/styles`。跨元件共用的尺寸維持只有一個擁有者，也就是 `src/config/ui-settings`；主題顏色只用 token，不寫死 hex。
- 元件名稱一律加 `O` 前綴（`OButton`、`OSwitch`、`ODropdownMenu`、`OSelectMenu`），等同 Nuxt UI 的 `U` 前綴。`Button`、`Switch`、`Select` 已經是原生 tag 或 `gpui-base` 的匯出，編譯器會優先把它們當成 builder，第 1 階段的 `scanComponents` 也會拒絕這些名稱。
- 遷移任務的 render 等價差異必須是零。只有 Task 13 可以宣告預期差異。
- debug 專用的程式碼只能放在 `src/vite-plus/inject`，production 版不能包含 `observeComponent` 的 props 參數或 variants 回報。
- 瘦身任務（Task 14、15、17）不能改變 persisted key、`ui-ids` 常數、host 命令、`src/build-entries.json` 的入口和事件順序，render 等價差異一律是零。skill 自己設定的目標（刪 15%、少 10 倍）不是通過條件，只回報實際前後數字。
- 加速任務（Task 18）可以自由選擇改法，但只能處理在本地量過基線的路徑。行為、事件順序、persisted key、ID 都不變，render 等價差異是零。benchmark 只留在本地，不能變成 repo 的測試、`vp run` 任務或 CI 檢查。skill 自己的目標（10–100 倍、100 ms、16.7 ms）不是通過條件，只回報前後數字。

## Review Focus

- **`ui` 覆寫和 variant 同時設定同一個 prop**：一律以 `ui` 為準，跟 Nuxt UI 相同。Task 2 的測試 `ui override wins over variants and app config` 負責。
- **build 時降級的方法鏈跟 runtime `applyStyle` 的結果不一樣**：畫面會在 production 和測試之間悄悄不同。Task 3 的測試 `lowered chain equals applyStyle` 對每個 slot、每種 variant 組合，以及包含 `hover` 的 `ui` 覆寫逐一比對。
- **`items` 是空陣列，或分組裡有空的群組**：不渲染分隔線，也不渲染空的群組；全部為空時顯示 `empty` slot。Task 7 的測試 `renders no separators for empty groups` 負責。
- **`disabled` 的項目**：滑鼠點擊和鍵盤都不能觸發 `onSelect`，而且要顯示 disabled 樣式。Task 7 的測試 `disabled item ignores click and keyboard` 負責。
- **`shared.json` 裡某個 key 的值壞掉或型別不對**：畫面要退回預設值，不能當掉。Task 10 的測試 `falls back to init on a corrupt value` 負責。
- **看起來沒人用、實際上靠設定或字串存活的程式碼**：mod 入口、`vp run` 任務、ui-id 字串、persisted key 都不會出現在 import 圖上。Task 14 的保留清單，以及 Step 5 比對刪除前後 `dist` 的檔案清單，負責擋下誤刪。
- **為了湊數字而放寬型別或刪測試**：瘦身 skill 允許刪「內部的測試」，本計畫不允許。Task 15 不刪也不改任何既有測試的預期值；Task 17 沒有 owner 核准就不刪任何測試。
- **變快了但行為變了，或 benchmark 悄悄進了 repo**：沒有本地基線的路徑不動；每個動過的路徑都要有改前改後的數字，以及 `check:render-equivalence --base <Task 18 Step 1 的 HEAD>` 的 0 筆差異；Task 18 的 commit 不能新增 benchmark 檔，也不能動 `vite.config.ts` 或 `.github`。Task 18 Step 5 和 Step 6 負責。

---

## 瘦身與加速 skill 的取捨（`sorrycc/skills`）

這 9 個 skill 都設定了 `disable-model-invocation: true`，Claude 不會自己觸發，只能由人在 session 輸入 `/<name>`。skill 本身沒有範圍參數，它們各自的目標（刪 15%、少 10 倍、快 10–100 倍）會蓋過本計畫的限制，所以每個任務都寫了完整的啟動指令。由 subagent 執行時，改成讀取 `~/.claude/skills/_sorrycc-skills__skills__<name>/SKILL.md`，並把同一句話當成任務說明；沒裝的話用 `npx skills add sorrycc/skills`（來自它的 README）。

| skill | 決定 | 理由 |
| --- | --- | --- |
| `prune-dead` | 納入，Task 14 | repo 沒有任何 unused-export 檢查，lint 只管區域變數；phase 2 刪掉舊元件後，是清理殘留的好時機 |
| `prune-complexity` | 納入，限 `src/ui`，Task 15 | `src/ui` 還有一批 `as any\|unknown` 和沒有窮盡檢查的 `switch` |
| `prune-tests` | 納入為 owner 決定，Task 17 | 它需要變異測試工具，repo 沒有，AGENTS.md 又禁止新增測試框架；沒有 mutation score 就不能證明刪測試是安全的 |
| `go-faster` | 納入，選配，放在最後，Task 18 | 改法由執行者自由發揮，但要先在本地量基線；benchmark 只留在本地，不進 repo 和 CI |
| `go-better` | 不納入 | 它要求乾淨的 branch checkout，並且會 push base branch；本計畫在 owner 核准前不 push |
| `frontend-rails` | 不納入 | repo 沒有網頁，UI 是原生 GPUI |
| `eval-skill`、`create-skill` | 不納入 | repo 沒有自己的 skills，沒有可以評測或建立的對象 |
| `ambition` | 不納入 | 它只改寫 prompt，不會改善 repo |

**新任務的順序和理由：**

1. Task 13（視覺整併）先做：它由 owner 決定，會產生預期差異；整併之後有些 variant 和 `ui` 覆寫會變成沒人用，Task 14 才清得到。
2. Task 14（`prune-dead`）先於 Task 15：先刪掉死碼，Task 15 的量測就不會把死碼算進去。
3. Task 15（`prune-complexity`）要等 Task 11 已經 commit 且工作區乾淨才開始。
4. Task 16（收尾驗證）結束第 2 階段，到這裡可以開 PR。Task 17、18 是選配後續（Task 17 需要 owner 決定），略過或延後都不影響第 2 階段完成。
5. Task 17（`prune-tests`）先於 Task 18：測試瘦身依賴最終的程式碼形狀。若 owner 想讓 Task 18 用完整的測試當閘門，可以對調這兩個任務。
6. Task 18（`go-faster`）放在最後：基線要量在最終的程式碼上。改法由執行者自由發揮，但行為和 render 等價不能變，owner 在審查 PR 時看報告即可。

---

### Task 1: 盤點（樣式、元件組合、輸入、表單、共用狀態）

**Files:**

- Create: `docs/superpowers/plans/2026-12-09-component-inventory.md`（放盤點結果，供之後所有任務使用）

- [ ] **Step 1: 寫一個盤點腳本**（放 scratchpad，不進 repo），用 `parseSync` 掃描 `src/ui`，產生以下五份清單：
  1. **視覺 builder 方法**：每個被呼叫的視覺方法名稱（例如 `px`、`rounded`、`bg`、`text_color`、`hover`），以及使用次數。這份清單決定 Task 2 `Style` 的第一版屬性。
  2. **元件組合**：每個 `<IconButton>`、`<DialogButton>`、`<ToggleSwitch>`、`<SettingsToggleSwitch>`、`<SelectionListItem>`、`<SelectTrigger>`、`<SelectList>` 呼叫處，以及 9 個 `*DropdownMenu` 函式（`AgentsAndUpdatesDropdownMenu`、`PortsDropdownMenu`、`WorkspaceCleanupDropdownMenu`、`StatusBarVisibilityDropdownMenu`、`StatusBarProviderUsageDropdownMenu`、`ResourceManagerActionsDropdownMenu`、`FloatingWorkspaceDropdownMenu`、`ResourceManagerDropdownMenu`、`KeepComputerAwakeDropdownMenu`）。記錄除了 `id`、`label`、事件處理以外的 prop 名稱和值的原始碼文字。
  3. **輸入框**：每個 `<Input>`、`<Textarea>`，以及對應的 `InputState.new`、`TextareaState.new` 和它註冊的事件，供 Task 8 使用。
  4. **表單型的對話框**：有輸入、驗證錯誤和送出動作的 View，以及它們管理文字、錯誤、忙碌狀態的欄位，供 Task 9 使用。
  5. **共用狀態 key**：每個 `shared(`、`setShared(` 的 key 常數、它的字串值，以及每個讀取端做的型別檢查，供 Task 10 使用。
- [ ] **Step 2: 把第 2 份清單依元件分組**，並為每一組命名：對應到 `variant`、`size`、`color` 的哪個值，或是需要 `ui` 覆寫。寫進盤點檔，每一組都列出呼叫處的 `file:line`。
- [ ] **Step 3: Commit** `docs: inventory styles, components, inputs, forms and shared state`

### Task 2: 樣式合約 `defineStyles`、`app.config` 和明確的 runtime 套用器（issue #90 第 0–1 階段）

**Files:**

- Create: `src/ui/runtime/style-properties.ts`（樣式屬性對應 GPUI 方法的表）
- Create: `src/ui/runtime/styles.ts`（`defineStyles`、`resolveStyles`、`applyStyle`、`dynamic`）
- Create: `src/ui/app.config.ts`
- Modify: `src/vite-plus/tasks/check/architecture-contract.ts`（`*.styles.ts` 的 import 限制）
- Test: `src/test/ui/runtime/style-properties.test.ts`、`src/test/ui/runtime/styles.test.ts`、`src/test/vite-plus/architecture-contract.test.ts`

**Interfaces:**

- Produces（`style-properties.ts`）：
  - `type ThemeToken`：沿用第 1 階段 `src/types/theme-macro.d.ts` 的型別。`type ColorValue = ThemeToken | Color`。
  - `type Style`：有限的唯讀屬性集合。第一版只收 Task 1 盤點到的屬性：`width`、`height`、`size`、`minWidth`、`maxWidth`、`minHeight`、`maxHeight`（`Length`，`width` 和 `height` 另外接受 `"full"`）；`padding`、`paddingX`、`paddingY`、`paddingLeft`、`paddingRight`、`margin`、`marginX`、`marginY`、`gap`（`number`）；`display: "flex"`；`direction: "row" | "column"`；`alignItems: "start" | "center" | "end"`；`justifyContent: "start" | "center" | "end" | "between"`；`flex: "none" | 1`；`radius: AbsoluteLength | "full"`；`borderWidth: 1`；`borderColor`、`background`、`color: ColorValue`；`fontSize: AbsoluteLength`；`opacity: number`；`overflow: "hidden"`；`cursor: "pointer"`；`hover: Style`。之後只在有實際用途時才擴充。
  - `STYLE_PROPERTIES: readonly { name: keyof Style; lower: (value: never) => readonly (readonly [method: string, args: readonly unknown[]])[] }[]`。陣列順序就是套用順序，固定不變。例如 `radius: "full"` 對應 `[["rounded_full", []]]`；`width: "full"` 對應 `[["w_full", []]]`；`color: "muted"` 對應 `[["text_color", [theme.muted]]]`。顏色 token 在套用時才查 `theme`。
- Produces（`styles.ts`）：
  - `defineStyles<S extends string, V extends Record<string, Record<string, unknown>>>(name: string, config: { slots: Record<S, Style>; variants?: { [K in keyof V]: { [O in keyof V[K]]: Partial<Record<S, Style>> } }; compoundVariants?: ({ [K in keyof V]?: keyof V[K] | (keyof V[K])[] } & { ui: Partial<Record<S, Style>> })[]; defaultVariants?: { [K in keyof V]?: keyof V[K] } }): Styles<S, V>`。`name` 是元件鍵，例如 `"button"`。
  - `resolveStyles<S, V>(styles: Styles<S, V>, selection: { [K in keyof V]?: keyof V[K] }, ui?: Partial<Record<S, Style>>): Readonly<Record<S, Style>>`。沒有 `ui` 時，依 selection 記憶化。
  - `applyStyle<T extends NativeElement>(el: T, style: Style, theme: Readonly<Record<string, string>>): T`：依 `STYLE_PROPERTIES` 的順序套用。元素沒有對應的方法時丟出 `Error`，訊息包含屬性名稱和方法名稱，不能默默略過。
  - `dynamic(style: Style): Style`：在 runtime 什麼都不做，只是讓編譯器知道這裡是刻意的動態路徑（Task 3）。
- Produces（`app.config.ts`）：`export const appConfig: { ui: Partial<Record<string, { slots?: Partial<Record<string, Style>>; variants?: Record<string, Record<string, Partial<Record<string, Style>>>>; compoundVariants?: unknown[]; defaultVariants?: Record<string, string> }>> }`，初始為 `{ ui: {} }`。
- 合併順序固定：元件的 `slots` → `appConfig.ui[name]` 的 `slots` → 每個 variant（`appConfig` 的同名 variant 會取代元件的）→ 依宣告順序套用每條命中的 compound → 實例的 `ui`。每一層都是以 slot 為單位做淺層合併，`hover` 再往下合併一層。

- [ ] **Step 1: 寫失敗的 `style-properties` 表格測試**：`STYLE_PROPERTIES` 的每個屬性一列，列出輸入值和預期的 `[method, args]`。另外加：`hex colors pass through unchanged`；`tokens read the theme passed at apply time`（同一個 style 配兩份不同的 theme，得到不同的顏色，證明沒有在建立時固定下來）；`every lowered method exists on the pinned host types`（用 `src/vite-plus/compiler/native-jsx/method-arity.json` 檢查每個方法名稱都存在）。
- [ ] **Step 2: 寫失敗的 `styles` 表格測試**（每一列都寫出完整的預期結果）：`uses default variants`；`selected variant overrides base slot`；`applies matching compound variants in order`；`app config replaces a component variant`；`ui override wins over variants and app config`；`merges hover one level deep`；`memoizes per selection`；`applyStyle calls methods in STYLE_PROPERTIES order`；`applyStyle throws for a method the element lacks`。
- [ ] **Step 3: 寫失敗的架構測試**：`*.styles.ts` import `@/stores/…`、`@/services/…`、`@/apis/…` 或 `herdr` 時，`check:architecture` 回報新規則 `styles-purity`；只 import `@/config/ui-settings/…` 和 `@/ui/runtime/styles` 時沒有問題。
- [ ] **Step 4: 執行**這三個測試檔，預期 FAIL。
- [ ] **Step 5: 實作**，讓三個測試檔通過。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings` 和 `node_modules/.bin/vp run check:architecture`，預期 PASS。
- [ ] **Step 7: Commit** `feat(ui): add the typed defineStyles contract and app config`

### Task 3: 在 build 時把 `style={…}` 降成 GPUI 方法鏈（issue #90 第 2 階段）

**Files:**

- Create: `src/vite-plus/compiler/native-jsx/style-lowering.ts`
- Modify: `src/vite-plus/compiler/native-jsx/compile.ts`（原生 tag 的 `style` prop）
- Modify: `src/vite-plus/compiler/native-jsx/plugin.ts`（新診斷 `style-static` 會讓 build 失敗）
- Modify: `src/vite-plus/compiler/native-jsx/generate-types.ts`（`NativeElementProps` 新增 `style?: Style`），然後用 `vpx src/vite-plus/tasks/check/herdr-types.ts --write` 重新產生 `src/types/herdr/native-jsx.d.ts`
- Test: `src/test/vite-plus/native-jsx/generate-types.test.ts`（新增一列：產生的 `NativeElementProps` 含有 `style?:`）
- Modify: `src/vite-plus/tasks/deploy/verify-profile.ts`
- Test: `src/test/vite-plus/native-jsx/style-lowering.test.ts`、`src/test/vite-plus/native-jsx/compile.test.ts`、`src/test/vite-plus/native-jsx/diagnostics.test.ts`

**Interfaces:**

- Consumes: `STYLE_PROPERTIES`、`applyStyle`、`dynamic`（Task 2），以及第 1 階段的 `__theme` hoist。
- Produces: `lowerStyle(source: StyleSource, expression: AstNode): { chain: string } | { applicator: string } | { diagnostic: string }`。`StyleSource` 只解析 AST，不執行任何模組。它可以讀取被 import 的 `*.styles.ts`，以及其中引用的 `@/config/ui-settings/**` 裡「`export const X = <數字或字串字面量>`」的常數。
- 支援的形式：
  1. `style={styles.slots.root}`：直接輸出方法鏈，例如 `.size(24).rounded(6).flex().items_center().text_color(__theme.muted)`。
  2. `style={ui.base}`，其中 `const ui = resolveStyles(styles, { variant: "ghost", size: "sm" })` 的 selection 全是字面量：在編譯期就選好 variant，輸出那一組的方法鏈。
  3. 同上，但 selection 是變數，而且沒有傳 `ui`：產生一個專用的套用函式，例如 `__button_base(el, variant, size, __theme)`，內部用 `switch` 分支，每個分支都是直接的方法鏈，不使用通用的直譯器。
  4. `style={dynamic(expr)}`：刻意的動態路徑，輸出 `applyStyle(el, expr, __theme)`。
  - 有 `ui` 覆寫時只有一種輸出形式：`ui === undefined ? <第 2 或第 3 種形式的方法鏈> : applyStyle(el, resolveStyles(styles, selection, ui).<slot>, __theme)`。不能在方法鏈後面再接一次 `applyStyle`，因為那樣會呼叫兩次 `.hover()`，在 GPUI 上第二次可能蓋掉第一次，variant 的 hover 顏色就會不見。
  - 其他形式一律回報 `style-static` 診斷並讓 build 失敗，訊息要寫出位置，並提示改用 `dynamic(…)`。不能自動退回 runtime。

- [ ] **Step 1: 寫失敗的表格測試**（`style-lowering.test.ts`），上面 4 種形式各一列，另外加：`resolves a ui-settings constant`；`orders methods by STYLE_PROPERTIES`；`hoists one theme read per function`；`reports a computed key`（`styles.slots[name]`）；`reports a spread inside a styles file`；`reports a non-literal value that is not a ui-settings constant`。
- [ ] **Step 2: 寫等價測試**（`style-lowering.test.ts`，`lowered chain equals applyStyle`）：對測試用 `*.styles.ts` fixture 的每個 slot、每一種 variant 組合，以及幾組 `ui` 覆寫（至少包含只改 `hover` 的一組、改 `hover` 加上一般屬性的一組），各跑一次「降級後的方法鏈」和 `applyStyle`，兩者都用 recording proxy，比較 `__node` 必須完全相同。這是本任務的零風險證明。
- [ ] **Step 3: 執行**，預期 FAIL。
- [ ] **Step 4: 實作**，讓測試通過。
- [ ] **Step 5: 在 `verify-profile.ts` 加規則**：production 輸出裡的 `applyStyle(` 呼叫數量，必須等於原始碼裡 `dynamic(` 的數量，加上有傳 `ui` 參數的 `resolveStyles(` 數量；不能有 styles 登錄表或 CSS 解析器。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp run check:herdr-types`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run build`、`node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`，預期 PASS。
- [ ] **Step 7: Commit** `feat(native-jsx): lower static styles to GPUI method chains at build time`

### Task 4: `OButton`（合併 `IconButton` 和 `DialogButton`）

**Files:**

- Create: `src/ui/components/button.tsx`
- Delete: `src/ui/components/icon-button.tsx`、`src/ui/components/dialog-button.tsx`
- Modify: 盤點檔列出的所有呼叫處（目前 `<IconButton` 有 25 處），以及 `activeIconButtonStyle` 的呼叫處
- Test: `src/test/ui/components/button.test.ts`（取代 `icon-button.test.ts`、`dialog-button.test.ts`）

**Interfaces:**

- Produces: `OButton(props: OButtonProps): NativeElement`，其中 `OButtonProps = { id: string; label: string; icon?: string | NativeElement; trailingIcon?: string | NativeElement; color?: "neutral" | "primary" | "error"; variant?: "solid" | "outline" | "soft" | "ghost" | "link"; size?: "xs" | "sm" | "md" | "lg"; square?: boolean; active?: boolean; disabled?: boolean; tooltip?: string; ui?: Partial<Record<"base" | "icon" | "label", Style>>; onClick: (event: ClickEvent, cx: Context) => void; children?: NativeElement | string | null }`。顏色值透過 `$theme` 取得，對應方式以盤點檔為準。

- [ ] **Step 1: 寫失敗的表格測試**：盤點檔裡的每一組都寫成一列，`props` 用新 API，預期結果是舊 API 渲染出的 `__node`。舊 API 的結果要在刪檔前先跑一次取得，再以字面量寫進測試資料。另外加三列：`disabled` 時不能有 `cursor_pointer` 和 hover；`active` 時使用前景色當背景；`tooltip` 為空字串時不呼叫 `tooltip`。
- [ ] **Step 2: 執行**測試，預期 FAIL。
- [ ] **Step 3: 實作 `OButton`。** 在 `src/ui/components/button.styles.ts` 用 `defineStyles("button", …)` 定義 slots：`base`、`icon`、`label`。元件內用 `const s = resolveStyles(styles, { color, variant, size }, ui)`，再寫 `<Button style={s.base}>`；有傳 `ui` 時才另外接 `dynamic(…)`。
- [ ] **Step 4: 執行**測試，預期 PASS。
- [ ] **Step 5: Codemod 所有呼叫處。** `onActivate` 改名為 `onClick`，`t` 刪除，平鋪的樣式 props 依盤點檔換成 `color`/`variant`/`size`，盤點檔標記為需要覆寫的就改用 `ui`。完成後執行 `grep -rnE "IconButton|DialogButton|activeIconButtonStyle|onActivate" src`，預期 0 筆。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings` 和 `node_modules/.bin/vp test run src`，預期 PASS。
- [ ] **Step 7: 執行** `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期 0 筆差異。
- [ ] **Step 8: Commit** `refactor(ui): replace IconButton and DialogButton with a variant OButton`

### Task 5: `OSwitch`，用 `checked` 和 `onUpdateChecked`

**Files:**

- Create: `src/ui/components/switch.tsx`
- Delete: `src/ui/components/switch/toggle-switch.tsx`、`src/ui/components/switch/settings-toggle-switch.tsx`
- Modify: 盤點檔列出的所有呼叫處
- Test: `src/test/ui/components/switch.test.ts`（取代兩個舊測試）

**Interfaces:**

- Produces: `OSwitch(props: { id: string; label: string; checked: boolean; onUpdateChecked: (checked: boolean, cx: Context) => void; description?: string; size?: "sm" | "md"; disabled?: boolean; ui?: Partial<Record<"base" | "track" | "thumb" | "label" | "description", Style>> }): NativeElement`。舊的 `SettingsToggleSwitch` 就是有傳 `description` 的 `OSwitch`。

- [ ] **Step 1: 寫失敗的測試**：盤點檔的每一組一列，預期結果是舊元件的 `__node`；另外加 `clicking calls onUpdateChecked with the negated value` 和 `disabled ignores clicks`。
- [ ] **Step 2: 執行**，預期 FAIL。
- [ ] **Step 3: 實作。**
- [ ] **Step 4: 執行**，預期 PASS。
- [ ] **Step 5: Codemod 呼叫處**，然後執行 `grep -rnE "ToggleSwitch|SettingsToggleSwitch" src`，預期 0 筆。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。
- [ ] **Step 7: Commit** `refactor(ui): replace toggle switches with OSwitch`

### Task 6: Header 和 TabBar 的樣式分離（issue #90 的第三個試點）

**Files:**

- Create: `src/ui/regions/header/header-controls.styles.ts`、`src/ui/regions/header/tab-item.styles.ts`
- Modify: `src/ui/regions/header/header-controls.tsx`、`src/ui/regions/header/tab-item.tsx`、`src/ui/regions/header/native-tab-bar.tsx`、`src/ui/regions/header/native-tab-bar-chrome.tsx`
- Modify 或 Delete: `src/ui/regions/header/theme.ts`（全部被取代才刪）
- Test: `src/test/ui/regions/header/` 下現有的測試

- [ ] **Step 1: 執行** header 現有的測試，記下目前的結果。
- [ ] **Step 2: 把靜態的視覺宣告搬進 `*.styles.ts`。** 會隨狀態改變的外觀（作用中、hover、拖曳中）寫成 variants。量測得到的寬度、拖曳位移、捲動位置、重新排序的計算，維持現在的動態寫法，不放進樣式檔。
- [ ] **Step 3: 執行** header 的測試，以及 `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。拖曳、重新排序和捲動的測試必須維持通過。
- [ ] **Step 4: Commit** `refactor(header): move header and tab styles into colocated stylesheets`

### Task 7: `ODropdownMenu` 和 `OSelectMenu`，資料用 `items` 傳入

**Files:**

- Create: `src/ui/components/dropdown-menu.tsx`
- Create: `src/ui/components/select-menu.tsx`
- Delete: `src/ui/components/select.tsx`
- Modify: 9 個 `*DropdownMenu` 函式所在的檔案（清單見 Task 1 Step 1），以及 `SelectionListItem`、`SelectionScrollArea`、`SelectTrigger`、`SelectList` 的所有呼叫處
- Test: `src/test/ui/components/dropdown-menu.test.ts`、`src/test/ui/components/select-menu.test.ts`（取代 `select.test.ts`）

**Interfaces:**

- Produces:
  - `type MenuItem = { id: string; label: string; icon?: string | NativeElement; kbds?: string[]; description?: string; color?: "neutral" | "error"; disabled?: boolean; active?: boolean; slot?: string; onSelect?: (event: ClickEvent, cx: Context) => void }`
  - `ODropdownMenu(props: { id: string; label: string; items: MenuItem[] | MenuItem[][]; open: boolean; onUpdateOpen: (open: boolean, cx: Context) => void; trigger: NativeElement; size?: "sm" | "md"; slots?: { item?: MenuSlot; itemLeading?: MenuSlot; itemTrailing?: MenuSlot; empty?: () => NativeElement } & Record<string, MenuSlot | undefined>; ui?: Partial<Record<"content" | "group" | "separator" | "item" | "itemLeading" | "itemLabel" | "itemTrailing", Style>> }): NativeElement`
  - `type MenuSlot = (ctx: { item: MenuItem; index: number; active: boolean }) => NativeElement`
  - `OSelectMenu<T>(props: { id: string; label: string; items: (MenuItem & { value: T })[]; value: T; onUpdateValue: (value: T, cx: Context) => void; size?: "sm" | "md"; ui?: … }): NativeElement`
- 如果某一項設定了 `slot: "x"`，就依序查 `slots[x]`、`slots[x + "Leading"]`、`slots[x + "Trailing"]`，跟 Nuxt UI 的 `#{{ item.slot }}` 規則相同。

- [ ] **Step 1: 寫失敗的測試**：
  - 每個被取代的 `*DropdownMenu` 和 `Select*` 呼叫處各一列，預期結果是舊實作的 `__node`（取得方式同 Task 4 Step 1）。
  - `renders groups with separators between non-empty groups`。
  - `renders no separators for empty groups`，以及 `renders the empty slot when all groups are empty`。
  - `disabled item ignores click and keyboard`。
  - `item slot overrides by item.slot name`。
  - `onSelect receives the original click event and cx`。
- [ ] **Step 2: 執行**，預期 FAIL。
- [ ] **Step 3: 實作。** 開關狀態沿用現有的 `Popover` 和 `HoverCard` 原生 tag，焦點處理沿用現有的 `FocusHandle` 做法，鍵盤操作必須跟被取代的實作完全相同。
- [ ] **Step 4: 執行**，預期 PASS。
- [ ] **Step 5: 遷移那 9 個函式。** 每個函式改成只組出 `items`，再回傳 `<ODropdownMenu>`。函式名稱和匯出保留，因為它們是 region 對外的介面。執行 `grep -rnE "SelectionListItem|SelectionScrollArea|SelectTrigger|SelectList" src`，預期 0 筆。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。
- [ ] **Step 7: Commit** `refactor(ui): add items-driven ODropdownMenu and OSelectMenu`

### Task 8: `defineModel`，以及 `OInput` 和 `OTextarea`（對應 Nuxt UI 的 `v-model`）

**Files:**

- Create: `src/ui/runtime/model.ts`
- Create: `src/ui/components/input.tsx`（匯出 `OInput`、`OTextarea`）
- Modify: 所有建立 `InputState` 或 `TextareaState` 的檔案（目前有 15 個 `<Input`、4 個 `<Textarea`、71 處 `InputState`，以 `grep -rn "InputState\|TextareaState" src/ui` 為準）
- Test: `src/test/ui/runtime/model.test.ts`、`src/test/ui/components/input.test.ts`

**Interfaces:**

- Produces: `defineModel(options: { value?: string; placeholder?: string; onUpdateValue?: (value: string, cx: Context) => void; onSubmit?: (value: string, cx: Context) => void }): Model`，其中 `Model = { readonly state: InputState; value(): string; set(value: string): void; focused(): boolean; focus(): void }`。`InputState` 要跨 render 保留，所以 model 只能在 View 的 `init` 或建構時建立，存在 class 欄位，不能在 `render` 裡建立。
- Produces: `defineTextareaModel(…)`，參數和回傳跟 `defineModel` 相同，但用 `TextareaState`。
- Produces: `OInput(props: { id: string; label: string; model: Model; size?: "sm" | "md"; color?: "neutral" | "error"; disabled?: boolean; icon?: string | NativeElement; trailing?: NativeElement; ui?: Partial<Record<"root" | "base" | "leading" | "trailing", Style>> }): NativeElement`，`OTextarea` 同理。

- [ ] **Step 1: 寫失敗的 model 測試**（用 stub 的 `InputState`）：
  - `change calls onUpdateValue then notify`：輸入 `"a"` → 先呼叫 `onUpdateValue("a", cx)`，再呼叫 `cx.notify()`，順序固定。
  - `submit calls onSubmit with the current value`。
  - `focus and blur update focused() and notify`。
  - `set replaces the value without calling onUpdateValue`。
- [ ] **Step 2: 寫失敗的元件測試**：盤點檔裡每一種 `<Input>`、`<Textarea>` 組合一列，預期結果是舊寫法的 `__node`；另外加一列 `color error draws the error border`。
- [ ] **Step 3: 執行**這兩個測試檔，預期 FAIL。
- [ ] **Step 4: 實作。** `defineModel` 只註冊 `change`、`submit`、`focus`、`blur` 四個事件，事件順序跟 `src/ui/overlays/worktree-dialog/native-worktree-dialog.tsx:197-212` 現在的寫法相同。
- [ ] **Step 5: 遷移所有呼叫處。** 每個 View 把 `InputState.new(...)` 和事件註冊換成一個 `defineModel(...)`，原本在 `change` 裡做的事（例如清除錯誤）搬到 `onUpdateValue`。完成後執行 `grep -rn "InputState.new\|TextareaState.new" src/ui`，預期只剩 `src/ui/runtime/model.ts`。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。
- [ ] **Step 7: Commit** `refactor(ui): bind inputs through defineModel and OInput`

### Task 9: `defineForm`，以及 `OForm` 和 `OFormField`（對應 Nuxt UI 的 `UForm`、`UFormField`）

**Files:**

- Create: `src/ui/runtime/form.ts`
- Create: `src/ui/components/form.tsx`（匯出 `OForm`、`OFormField`）
- Modify: 盤點檔列為表單的檔案。至少有 `src/ui/overlays/worktree-dialog/native-worktree-dialog.tsx`、`src/ui/regions/source-control/create-pr-dialog.tsx`、`src/ui/regions/bottom-resource-manager/workspace-cleanup-dialog.tsx`。
- Test: `src/test/ui/runtime/form.test.ts`、`src/test/ui/components/form.test.ts`

**Interfaces:**

- Consumes: `defineModel`（Task 8）。
- Produces: `defineForm<S extends Record<string, string | boolean>>(options: { state: S; validate?: (state: Readonly<S>) => FormError<S>[]; onSubmit: (state: Readonly<S>, cx: Context) => void | Promise<void> }): Form<S>`。
- Produces: `type FormError<S> = { name: (keyof S & string) | "$form"; message: string }`。
- Produces: `Form<S> = { state(): Readonly<S>; model<K extends keyof S & string>(name: K): Model; set<K extends keyof S & string>(name: K, value: S[K]): void; errors(name?: keyof S & string | "$form"): string[]; submitting(): boolean; submit(cx: Context): Promise<boolean>; reset(): void }`。字串欄位的 `model(name)` 每個欄位只建立一次。
- Produces: `OForm(props: { id: string; form: Form<any>; children: NativeElement | NativeElement[] }): NativeElement`；`OFormField(props: { form: Form<any>; name: string; label: string; description?: string; required?: boolean; children: NativeElement; ui?: Partial<Record<"root" | "label" | "description" | "error", Style>> }): NativeElement`。欄位有錯誤時，在欄位下方顯示第一筆錯誤。

- [ ] **Step 1: 寫失敗的表格測試**（`form.test.ts`）：
  - `validates before submit`：`validate` 回傳一筆錯誤 → `submit` 回傳 `false`，沒有呼叫 `onSubmit`，`errors("branch")` 等於 `["<訊息>"]`。
  - `clears a field error when that field changes`：其他欄位的錯誤保留。
  - `ignores submit while submitting`：`onSubmit` 還沒結束時再按一次 → `onSubmit` 只被呼叫 1 次。
  - `keeps state and reports $form when onSubmit throws`：訊息出現在 `errors("$form")`，`state()` 不變，表單仍然可以再送出。
  - `reset restores the initial state and clears errors`。
- [ ] **Step 2: 寫失敗的元件測試**：每個遷移的對話框一列，預期結果是舊實作的 `__node`；另加 `shows the first field error under the field`。
- [ ] **Step 3: 執行**，預期 FAIL。
- [ ] **Step 4: 實作。** 字串欄位的 `onSubmit`（在輸入框按 Enter）呼叫 `form.submit(cx)`，跟現在 worktree 對話框按 Enter 就執行的行為相同。
- [ ] **Step 5: 遷移列出的對話框。** View 裡原本的 `text`、`error`、`busy` 這類欄位改由 form 管理，View 只保留互動狀態（焦點、選取）。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。
- [ ] **Step 7: Commit** `refactor(ui): manage dialog forms with defineForm and OForm`

### Task 10: `defineState`，型別化的共用狀態（對應 Nuxt 的 `useState`）

**Files:**

- Create: `src/stores/shared-state.ts`（不能放 `src/storage/`：`check:architecture` 的 `ui-import-storage` 規則禁止 `src/ui` import storage；`ui` → `stores` 是允許的）
- Modify: 每個 shared key 常數所在的模組（例如 `src/config/definitions/bottom-status-bar-state.ts`），在 key 旁邊加上對應的 `defineState`
- Modify: `src/ui` 裡所有直接呼叫 `shared(` 和 `setShared(` 的地方（目前 `setShared(` 有 120 處）
- Test: `src/test/stores/shared-state.test.ts`

**Interfaces:**

- Produces: `defineState<T>(key: string, options: { init: () => T; parse: (raw: unknown) => T | undefined }): SharedState<T>`，其中 `SharedState<T> = { readonly key: string; get(): T; set(value: T): void; update(change: (previous: T) => T): void }`。`get()` 回傳 `parse(shared(key)) ?? init()`；`set` 呼叫 `setShared(key, value)`。
- Produces: 一份清單 `SHARED_STATES: readonly SharedState<unknown>[]`（放在 `src/stores/shared-state.ts`），讓 DevTools 和測試能列出全部 key。

- [ ] **Step 1: 寫失敗的測試**：
  - `returns init when the key is missing`。
  - `falls back to init on a corrupt value`：`shared(key)` 是錯誤的型別 → 回傳 `init()`，不丟出例外。
  - `writes through setShared with the same key`。
  - `keeps every persisted key string`：`SHARED_STATES` 的每個 `key`，跟遷移前在 `src/ui` 用到的 key 常數值完全相同。用 `test.each` 列出每個 key 的字面量。
- [ ] **Step 2: 執行**，預期 FAIL。
- [ ] **Step 3: 實作**，讓測試通過。
- [ ] **Step 4: 遷移。** 每個 key 定義一次 `defineState`，`parse` 必須涵蓋現在讀取端的所有檢查（例如 `typeof value === "object"`），不能放寬。讀取都放在各畫面的 `<surface>Model` 函式裡，寫入都放在事件處理或命名的 effect 函式裡。完成後執行 `grep -rn "setShared(\|\bshared(" src/ui`，預期 0 筆。
- [ ] **Step 5: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。
- [ ] **Step 6: Commit** `refactor(ui): read and write shared state through typed defineState`

### Task 11: 移除主題參數 `t`

**現況（截至合併 commit `f285747f`）：做到一半，不能當成已完成，目前 `docs/nuxt-dx` 是紅的。**

- 來源：`7bcda604`，原本放在 `wip/task11-theme-migration` 分支，commit 訊息寫著「do not merge as-is」。它把 `t.<token>` 換成 `$theme.<token>`（刪 1146 處、加 1164 處），共改 106 個檔案：90 個 UI、13 個測試、1 個型別檔、1 個編譯器檔、1 個計畫文件。
- 合併前（`65513db5`）：`vp check` 通過；測試 368 個檔案、5478 個測試全過。
- 合併後（`f285747f`）：`vp check` 有 67 個錯誤（24 個檔案）和 83 個警告；測試有 48 個檔案、331 個測試失敗，另外 7 個測試檔連載入都失敗。
- 錯誤種類：31 個呼叫的參數數量不對（函式刪了 `t`，呼叫處沒跟上）、14 個找不到名稱、14 個型別不符、8 個其他。警告全是用不到的 import 或變數。測試失敗主要是 `t is not defined`、`__theme is not defined`、編譯器的 `bare $theme is not supported; use $theme.<token>`（`usage-stats-dialog.tsx`），以及測試用的 host mock 沒有 `theme`。
- 後果：Task 11 的 Step 1–4 都還沒完成。Task 12 之後的任務要等 Task 11 回到全綠；Task 14、15 的開始條件也要求 Task 11 已 commit。
- 完成標準：`vp check --deny-warnings` 是 0 個錯誤、0 個警告；`vp test run src` 沒有失敗或載入不了的測試檔，測試總數跟合併前的 5478 不同時，要在 commit 訊息說明原因；`check:render-equivalence --base 65513db5` 是 0 筆差異。

**建議的處理順序**（來自對那 67 個錯誤和 331 個失敗測試的分析）：

1. 先處理讓測試檔載入失敗的編譯錯誤：`src/ui/regions/bottom-navigation/usage-stats-dialog.tsx` 的 `bare $theme is not supported; use $theme.<token>`（`$theme` 後面一定要接 token 名稱）。有 7 個測試檔因此載不進來，會遮住其他失敗。
2. `__theme is not defined`（23 個失敗）：這是 hoist 的問題，不是打錯字。先讀 WIP 對 `src/vite-plus/compiler/native-jsx/theme-tokens.ts` 的改動（加了 1 行），確認 `$theme.<token>` 有沒有被用在 hoist 不到的位置，例如 module 層、class 欄位、不在函式內的 helper。不要新增全域的 `__theme`。先找到根因再修（重現、找根因、再修）。
3. 測試用的假 host `src/test/stubs/herdr.ts` 沒有匯出 `theme`（14 個失敗）：補上。這是測試環境，不算放寬檢查。
4. 31 個呼叫參數數量不對：照新的函式簽名改呼叫處。83 個沒用到的 import 和變數：直接刪。
5. 測試只在函式簽名改了的地方改呼叫，預期值不能動。注意 `src/test/ui/overlays/agent-launch-options/agent-config-view.test.ts:992` 還傳著舊的 `theme` 參數。
6. 最後跑 Step 2 的 grep 和 Step 3 的三個檢查。

**Files:**

- Modify: 所有還在接收或傳遞主題 `t` 的 `src/ui` 檔案（以 `grep -rnE "\bt: [A-Za-z]*Theme[A-Za-z]*\b|\bt=\{t\}" src/ui` 為準）

- [x] **Step 1: 把每一處 `t.<token>` 換成 `$theme.<token>`**，刪掉 `t` 參數、型別和傳遞。原本有 fallback 的（例如 `accent ?? hover`）要原樣保留。
- [x] **Step 2: 執行** `grep -rnE "\bt: [A-Za-z]*Theme[A-Za-z]*\b|\bt=\{t\}" src/ui`，預期 0 筆。原本的寫法 `\bt: [A-Za-z]*Theme\b` 抓不到 `t: ThemeColors` 和 `t: ThemeTokens` 這類型別名稱，合併後仍有殘留（例如 `src/ui/regions/right-sidebar/native-right-sidebar-header.tsx:149`），所以改成上面這個。
- [x] **Step 3: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base 65513db5`，預期都 PASS，且 0 筆差異。`--base` 用合併前的 `65513db5`，因為現在的 `HEAD` 是紅的，沒辦法當比對基準。
- [x] **Step 4: Commit** `refactor(ui): read theme tokens through $theme instead of drilling t`

### Task 12: DevTools 透視：元件、樣式和資料

**Files:**

- Modify: `src/vite-plus/compiler/native-jsx/compile.ts`（debug 版的 `renderComponent` 把 props 交給 `observeComponent`）
- Modify: `src/vite-plus/inject/entries/debug.ts:560-566`（`observeComponent(name, sourceId, fn, props)`）
- Modify: `src/vite-plus/inject/observability/component-tree.ts`（`markComponent` 記錄 props 預覽和來源標記）
- Modify: `src/ui/runtime/styles.ts`、`src/ui/runtime/form.ts`、`src/stores/shared-state.ts`（各新增一個 `observe*` hook，預設什麼都不做；debug 入口會換成實際的回報函式）
- Modify: `src/vite-plus/inject/devtools/devtools-model.ts`、`devtools-view.tsx`（新增 Props、Styles、Items、Slots、Form、State 面板和 Registry 分頁）
- Modify: `src/vite-plus/inject/devtools/devtools-remote.ts`（新增 `openInEditor` 和 `setSharedState` 指令）
- Modify: `src/vite-plus/tasks/deploy/verify-profile.ts`（production 不能出現 `observe*` 回報、`openInEditor` 和 `setSharedState`）
- Test: `src/test/vite-plus/native-jsx/compile.test.ts`、`src/test/vite-plus/inject/observability/component-tree.test.ts`、`src/test/vite-plus/inject/devtools/devtools-model.test.ts`

**Interfaces:**

- Produces: `type StyleLayer = "component" | "app.config" | "variant" | "compound" | "ui"`。
- Produces: `type ComponentInspection = { name: string; sourceId: string; props: ValuePreview; provenance: Record<string, "passed" | "default" | "app.config" | "ui">; styles?: { selection: Record<string, string>; compounds: number[]; slots: Record<string, { value: ValuePreview; layers: Record<string, StyleLayer> }> }; items?: ValuePreview; slots?: Record<string, string>; form?: { state: ValuePreview; errors: Record<string, string[]>; submitting: boolean } }`，掛在元件樹的節點上。
- Produces: `type StateInspection = { key: string; value: ValuePreview; parsed: boolean }[]`，來源是 `SHARED_STATES`（Task 10）。`parsed: false` 表示目前的值沒通過 `parse`，畫面用的是 `init()`。
- Produces: devtools 指令 `openInEditor(sourceId: string)`。它用 `herdr` 的 `exec("code", ["-g", "<abs file>:<line>:<col>"])` 開啟檔案；編輯器指令可以用 debug 設定 `devtools.editor` 覆寫，預設是 `code`。
- Produces: devtools 指令 `setSharedState(key: string, json: string)`。只接受 `SHARED_STATES` 裡的 key，而且值必須通過該 key 的 `parse`，否則拒絕並顯示原因。

- [x] **Step 1: 寫失敗的編譯測試**：debug 版的 `<OButton id="a" size="sm" />` 輸出為 `observeComponent("OButton", "<sourceId>", OButton, __p)(__p)`，其中 `__p = { id: "a", size: "sm" }` 只建立一次。production 版的輸出不變。
- [x] **Step 2: 寫失敗的元件樹測試**：
  - `records passed props with provenance`：傳入的 key 標記為 `passed`，元件預設值標記為 `default`。
  - `records the layer of every style property`：`app.config` 設定 `radius`、variant 設定 `color`、`ui` 設定 `size` → 每個屬性的 `layers` 都標對。
  - `records form state and errors`。
  - `previews unsafe component props`：函式顯示為 `fn`，循環參照顯示為 `[Circular]`，長度 200 的陣列只預覽 50 項並註明總數。
- [x] **Step 3: 寫失敗的 devtools model 測試**：
  - 選取元件節點後，Props、Styles、Items、Slots、Form 面板的資料正確。
  - State 面板列出 `SHARED_STATES` 的每個 key；`setSharedState` 遇到沒通過 `parse` 的值會被拒絕，`shared` 不變。
  - Registry 分頁掃描 `src/ui/components` 的匯出，列出名稱、檔案、使用次數和可用的 variants，使用次數依元件樹計算。
- [x] **Step 4: 執行**這三個測試檔，預期 FAIL。
- [x] **Step 5: 實作**，讓三個測試檔通過。把現有的 prop override 機制擴充到元件 props 和 variant 選擇：改了值之後重新渲染，元件會收到覆寫後的值。
- [x] **Step 6: 執行** `node_modules/.bin/vp run build && node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`，預期 PASS，而且 `verify-profile` 確認 production 版沒有這些程式碼。
- [ ] **Step 7: 手動驗收。** 用 `HERDR_APP_HOME` 指向隔離的 home 執行 `vp run apply:debug`，開啟 DevTools，用 Pick 選一個 bottom-ports 的按鈕。確認 Props 面板有 `variant`、`size` 和來源標記；Styles 面板標出每個屬性來自哪一層；按「在編輯器開啟」會跳到呼叫處的行號。接著打開 worktree 對話框，確認 Form 面板顯示輸入的文字和驗證錯誤。 不能碰正式（live）的 layout，不能使用改過的 host（要用原版 Herdr.app），測試用的暫時 mod 用完要刪掉。如果這一步做不到（例如沒有 computer use），照實寫「未驗證」，不能勾選為通過。
- [x] **Step 8: Commit** `feat(devtools): inspect component props, style layers, forms and shared state`

**實作註記（Task 12）：** 只有 styles 需要 runtime hook（`setStyleObserver`），因為 variant 選擇和 `ui` 只在 `resolveStyles` 裡才看得到。form 和 shared state 不需要新增 `observe*` hook：debug 端直接從元件收到的 `form` prop 讀 `state()`／`errors()`／`submitting()`，並從 `SHARED_STATES` 讀共用狀態，所以 `form.ts` 沒有改，`shared-state.ts` 只新增 `accepts(value)`（`setSharedState` 用它驗證）。`openInEditor` 的編輯器和原始碼根目錄由 build 時的 `ORCA_DEVTOOLS_EDITOR`（預設 `code`）和 `root` 決定。Registry 分頁的檔案欄來自 build 時掃描 `src/ui/components` 的 `O*` 匯出（`aot-tree-plugin.ts`）。**Step 7 未驗證**：沒有用隔離的 `HERDR_APP_HOME` 開 DevTools 做手動驗收（需要 computer use 操作原版 Herdr.app），所以沒有勾選。**與計畫不同的地方：** 介面寫的是用 debug 設定 `devtools.editor` 覆寫編輯器，repo 裡沒有可讀取的 debug 設定檔（只有 build 時讀的 `.vite/logpoints.json`），所以改成 build 時的環境變數 `ORCA_DEVTOOLS_EDITOR`。

### Task 13: 視覺整併提案（需要 owner 決定）

**Files:**

- Modify: `docs/superpowers/plans/2026-12-09-component-inventory.md`

- [x] **Step 1: 從盤點檔找出只差一點點的組合**，例如尺寸只差 1 px、圓角不同的幽靈按鈕。為每一組提出要合併到哪個 variant，並列出所有受影響的呼叫處。
- [x] **Step 2: 對每個提案執行** `check:render-equivalence --base HEAD --expect <role>`，把會產生的差異寫進盤點檔（`--expect` 參數已確認存在，見 `src/vite-plus/tasks/check/render-equivalence.ts`）。
- [x] **Step 3: 停下來交給 owner。** 只有 owner 核准的提案才實作，每個提案一個 commit，commit 訊息列出預期差異。Task 17 Step 2 的三選一在同一則訊息一起問。

### Task 14: 刪除沒有活路徑的程式碼（`prune-dead`）

**Files:**

- Modify: 以可達性分析的結果為準，刪除範圍不事先指定
- Modify: `docs/superpowers/plans/2026-12-09-component-inventory.md`（新增「prune-dead 報告」：前後數字表和保留清單）

**啟動方式：** `prune-dead` 自己的目標是刪 15% 並移除未使用的依賴，所以不能只輸入 `/prune-dead`。owner 在 session 輸入下面這一行：

`/prune-dead 依 docs/superpowers/plans/2026-12-09-nuxt-dx-phase-2.md 的 Task 14 執行；Global Constraints 和 Task 14 的保留清單優先於本 skill 的目標，不要自己移除依賴`

**保留清單**（靜態可達性看起來沒人用，但不能刪）：

- `vite.config.ts` 的 `nativeOrcaEntries`（含 `src/vite-plus/inject/entries/observed.ts` 和 `debug.ts`），以及 `src/build-entries.json` 的全部 32 個 mod 入口。
- `src/vite-plus/tasks/**` 和 `src/test/benchmark/*`，它們只透過 `vp run` 執行。
- `.github/scripts/**`。
- `src/vite-plus/compiler/native-jsx/method-arity.json`，以及產生出來的 `src/types/herdr/*`。
- `src/config/definitions/ui-ids` 的匯出，原生互動定義和探索會用字串引用它們。
- `SHARED_STATES` 的 key，以及每一個 persisted key 常數。
- Task 12 新增的 `observe*` hook，預設不做事，debug 入口才會換成實際的函式。
- 被 `check:*` 或 `verify-profile` 用字串比對的名稱。
- `vite.config.ts` 載入的所有模組（例如 `src/vite-plus/compiler/**`），以及它用字串指到的檔案。
- `tsconfig.json` 的 `include` 納進來的所有 ambient `.d.ts`，例如 `src/types/theme-macro.d.ts`，它們不會被 import。

- [x] **Step 1: 開始條件和基線。** Task 13 已經完成（核准的項目已實作，或 owner 明確略過），而且 `git status` 是乾淨的。記錄：`vp test run src` 的通過數、`vp run build` 後的 `find dist -type f | sort` 和 `main.js` 的 bytes、`src/ui` 與 `src/vite-plus` 的檔案數和總行數、`check:render-equivalence --base HEAD` 的結果（預期 0 筆差異）。
- [x] **Step 2: 寫一個可達性腳本**（放 scratchpad，不進 repo，不新增 knip 這類依賴），用 `parseSync` 從入口建立 import 圖。入口是 `nativeOrcaEntries`、`src/build-entries.json` 的每個 mod、`vite.config.ts` 每個 `vp run` 任務會執行的檔案，以及 `vite.config.ts` 本身和它 import 的所有模組（編譯器外掛不是任何 `vp run` 任務執行的，只有從這裡才找得到）。測試檔另外標記，用來區分「只被測試用到」。產出三份清單：(a) 從任何入口都到不了的檔案；(b) 沒有任何 importer 的 export；(c) 只被測試用到的程式碼。
- [x] **Step 3: 用上面的保留清單過濾這三份清單**，過濾掉的項目和理由寫進報告。
- [x] **Step 4: 一批一批刪除 (a) 和 (b)。** 每一批刪完都執行 `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS 且 0 筆差異。(c) 只有在整個模組一起刪的時候，才連同它專屬的測試檔一起刪，commit 訊息列出被刪的測試檔；不刪測試檔裡的單一案例。沒有任何 import 的 `package.json` 依賴只列在報告裡，由 owner 決定是否移除。
- [x] **Step 5: 完整驗證。** 執行 `node_modules/.bin/vp run check:config`、`node_modules/.bin/vp run check:ui-ids`、`node_modules/.bin/vp run check:architecture`、`node_modules/.bin/vp run check:herdr-types`、`node_modules/.bin/vp run build`、`node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`，預期都 PASS；`find dist -type f | sort` 跟 Step 1 的結果逐項相同（`dist` 的檔名沒有雜湊）。只有報告裡點名、而且 owner 同意移除的資產可以從清單消失。
- [x] **Step 6: 在報告裡寫前後表**（檔案數、行數、export 數、`main.js` bytes）和實際縮減的百分比。沒達到 skill 的 15% 就照實寫，不為了湊數去動保留清單裡的東西。
- [x] **Step 7: Commit**，每一批一個，`chore: remove code with no live path from an entry point`

### Task 15: 收緊 `src/ui` 的型別（`prune-complexity`，限 `src/ui`）

**Files:**

- Modify: Step 1 清單列出的 `src/ui/**` 檔案
- Modify: `docs/superpowers/plans/2026-12-09-component-inventory.md`（新增「prune-complexity 報告」）

**啟動方式：** `prune-complexity` 的範圍是整個 repo，還會自己開最嚴格的 lint 並刪內部測試，所以不能只輸入 `/prune-complexity`。owner 在 session 輸入下面這一行：

`/prune-complexity 依 docs/superpowers/plans/2026-12-09-nuxt-dx-phase-2.md 的 Task 15 執行，範圍只有 src/ui；Global Constraints 優先於本 skill 的目標，不要新增 lint 規則，不要刪或改任何既有測試的預期值`

- [x] **Step 1: 開始條件和基線。** Task 11 和 Task 14 已經 commit，而且 `git status` 是乾淨的（不能疊在別人未 commit 的變更上）。用 scratchpad 腳本量測並記錄：`any` 型別、`as any` 和 `as unknown`（Task 11 commit 前量到 30 個，分布在 18 個檔案，以這一步的數字為準）、對字串聯集做的 `switch` 而且沒有窮盡檢查的（`src/ui` 有 15 個 `switch`，逐一確認）、cyclomatic complexity 最高的 20 個函式。
- [x] **Step 2: 只做行為不變的重構。** `any` 和 `as any|unknown` 換成精確的型別，或在邊界 parse 一次；對聯集的 `switch` 加上編譯期的窮盡檢查，寫法沿用 repo 現有的 `const exhaustive: never = <值>;`（見 `src/stores/workspace/options.ts:439`）。不動：匯出的 View 函式簽名、`items` 和 slots 的 API、ID、事件順序、`<surface>Model` 的讀取方式。不新增 lint 規則，也不改 `vite.config.ts`。
- [x] **Step 3: 一個畫面（資料夾）一個 commit。** 每個 commit 之後都執行 `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS 且 0 筆差異。既有測試的預期值一個都不改；型別收緊讓測試需要改型別時，只改型別，並在 commit 訊息說明。
- [x] **Step 4: 在報告裡寫每個區域的前後數字**（`any`、cast、沒有窮盡檢查的 `switch`、行數）。達不到 skill 的 3 倍時，寫出阻礙（例如本質上的複雜度，或外部呼叫端依賴的公開 API），不勉強。
- [x] **Step 5: Commit** `refactor(ui): replace casts and open switches with precise types`

### Task 16: 收尾驗證

Task 16 結束第 2 階段，到這裡可以開 PR。Task 17、18 是選配後續（Task 17 需要 owner 決定）：略過或延後都不影響第 2 階段完成；有做的話，各自結束時重跑本任務的 Step 1，並把前後表補進 PR 描述。

- [x] **Step 1: 執行完整檢查**，每一項都要 PASS：`node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp run check:config`、`node_modules/.bin/vp run check:ui-ids`、`node_modules/.bin/vp run check:architecture`、`node_modules/.bin/vp run check:herdr-types`、`node_modules/.bin/vp test run src --coverage`、`node_modules/.bin/vp test run .github/scripts`、`node_modules/.bin/vp run build`、`node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`，以及 `node_modules/.bin/vp run check:render-equivalence --base 13394c74`（預期 0 筆差異，Task 13 核准的項目除外）。`13394c74` 是第 2 階段開始前的最後一個 commit，也就是 Task 2 的 `e2472406` 的前一個。
- [x] **Step 2: 在 PR 描述記錄** `main.js` 在第 2 階段前後的 bytes、`src/ui` 的總行數、import 總行數，以及被刪掉的元件 API 數量。另外附上 Task 14 和 Task 15 報告裡的前後表。第 2 階段之前的 `main.js` bytes 要在 `13394c74` 的乾淨 worktree 上 `vp run build` 才量得到：`git worktree add <暫存路徑> 13394c74`，量完就移除。

### Task 17: 測試瘦身提案（`prune-tests`，需要 owner 決定，選配）

測試是前面每個任務的驗證關卡，所以這個任務放在 Task 16 通過之後。它排在 Task 18 前面；選 (C) 時被刪的測試必須有相等或更高的 mutation score，Task 18 的閘門不會變弱。

**Files:**

- Modify: `docs/superpowers/plans/2026-12-09-component-inventory.md`（新增「prune-tests 提案」）

**為什麼不能直接跑 `/prune-tests`：** 它要先做出完整的變異測試 kill matrix，才能證明刪掉的測試沒有放過任何現在抓得到的 bug。repo 沒有變異測試工具（`package.json` 沒有 Stryker，`scripts` 是空的），AGENTS.md 禁止新增測試框架和自訂 test runner；手動注入錯誤同樣是自訂流程。沒有 mutation score，就不能做 skill 要求的刪除。

- [ ] **Step 1: 唯讀分析，不刪任何檔案。** 列出 `src/test` 的 366 個測試檔和 `.github/scripts` 的 3 個。名稱帶 `extra`、`coverage`、`legacy`、`flow` 的檔案（目前 33 個）跟它們的主檔配成對，例如 `sidebar-visibility-controller` 和 `sidebar-visibility-controller-extra`，標出每一對的案例能不能直接合併成同一個 `test.each` 表。
- [ ] **Step 2: 停下來交給 owner，三選一。** (A) 不做。(B) 只合併成對的檔案，所有案例都保留，只減少檔案數和重複的 setup，不需要新工具。(C) 允許新增變異測試工具當 devDependency，並先修改 AGENTS.md 的測試規則，之後才能依 kill matrix 刪測試。owner 沒有回答時，預設 (A)，不刪任何測試。
- [ ] **Step 3: 只實作 owner 核准的選項。** 每次 commit 之後都重跑 Task 16 Step 1 的完整檢查。選 (C) 時還要附上前後的 mutation score（必須相等或更高），並以隨機順序、以及每個測試檔單獨執行保留下來的測試。
- [ ] **Step 4: Commit**，每個核准的提案一個，commit 訊息列出被合併或刪除的檔案。

### Task 18: 加速（`go-faster`，選配，放在最後）

放在最後的原因：前面所有任務的等價閘門和 Task 16 的完整檢查都通過之後，才有一個穩定的基線可以量。改法由執行者自由發揮，owner 在審查 PR 時看報告。

**benchmark 只留在本地：** 量測用的腳本放 scratchpad，不進 repo，不新增 `vp run` 任務，不是測試，也不進 CI。skill 要求的「數字變差就失敗」的檢查不做。報告裡只記錄數字、量測的指令和機器條件，讓別人想重跑時知道怎麼量。

**Files:**

- Modify: Step 4 挑出的路徑所在的 `src/**` 檔案
- Modify: `docs/superpowers/plans/2026-12-09-component-inventory.md`（新增「go-faster 報告」：路徑、基線、熱點、改後數字）

**啟動方式：** `go-faster` 的範圍是整個產品，目標是 10–100 倍，並且要求加上「數字變差就失敗」的檢查，所以不能只輸入 `/go-faster`。owner 在 session 輸入下面這一行：

`/go-faster 依 docs/superpowers/plans/2026-12-09-nuxt-dx-phase-2.md 的 Task 18 執行，改法自由發揮，但只處理在本地量過基線的路徑；行為不變、render 等價差異為零；不要新增依賴；benchmark 只留在本地，不要新增 benchmark 檔、vp run 任務、測試或 CI 檢查；Global Constraints 優先於本 skill 的目標`

- [x] **Step 1: 開始條件。** Task 16 的 Step 1 全部 PASS（Task 17 若有做，也已經重跑過），而且 `git status` 是乾淨的。記下目前的 HEAD，之後每個路徑的 `check:render-equivalence --base` 都以它為準。
- [x] **Step 2: 在本地量基線。** 在 scratchpad 寫量測腳本，量法自己決定。可以量：用測試用的 recording proxy 當 host，量代表性畫面（200 個 `OButton`、200 筆 `items` 的 `ODropdownMenu`、檔案總管的 1000 列、agent 清單）的元素樹建構時間；現有的 `vp run benchmark:git-status` 和 `vp run benchmark:host-calls`（照原樣執行，不修改）；用 `vp run build:profiling` 加上 `src/vite-plus/inject/observability/profile.ts` 找出熱點；`main.js` 的 bytes。每個量測至少跑 11 次取中位數，連跑兩輪，兩輪的差異一起記下來。
- [ ] **Step 3: native 實機的路徑。** 啟動、開啟 overlay、捲動大清單這類只有實機才量得到的路徑，用 computer use 對實際操作計時，不寫 native 測試案例，只在 macOS 上量。
- [x] **Step 4: 自己挑路徑。** 依基線和熱點挑最值得動的路徑，報告裡寫挑選和不動的理由。如果某個改法需要改公開 API、ID、persisted key，或需要新依賴，停下來交給 owner。
- [x] **Step 5: 一個路徑一個 commit。** 每個 commit 之後都執行 `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base <Step 1 的 HEAD>`（預期 0 筆差異），再用同一支本地腳本重量該路徑，把前後數字記進報告。不能放寬任何既有的斷言。每個路徑最多 10 輪「量測 → 修正」，到了還沒改善就停下來回報。
- [x] **Step 6: 確認 benchmark 沒有進 repo，並重跑完整檢查。** `git diff --name-status <Step 1 的 HEAD>..HEAD` 不能出現新增的 benchmark 檔，也不能出現 `vite.config.ts` 或 `.github/**` 的變更；然後重跑 Task 16 Step 1 的每一項，預期都 PASS。
- [x] **Step 7: 報告前後表。** 沒變快就照實寫，不為了數字去改行為；到不了目標的路徑，寫出它目前的 p99 和擋住它的硬限制。Commit 訊息用 `perf(<範圍>): <改了什麼>`，並列出改前改後的數字。
