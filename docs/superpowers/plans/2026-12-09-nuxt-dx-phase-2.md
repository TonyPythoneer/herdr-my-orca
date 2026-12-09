# Nuxt 等級 DX 第 2 階段實作計畫：Nuxt UI 風格元件與 DevTools 元件透視

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把元件改成 Nuxt UI 的用法：用語意化的 `color`、`variant`、`size`，透過 `app.config` 和 `ui` prop 定製，資料用 `items` 傳入，自訂內容用 slots，雙向綁定用 `value` 加 `onUpdateValue`。同時讓 DevTools 能檢視每個元件收到的資料。

**Architecture:** 新增一個很小的 variants runtime（`defineVariants`、`resolveVariants`，結果會記憶化）和一份 `src/ui/app.config.ts`。每個元件一次改寫到位，所有呼叫處用 codemod 遷移，舊 API 不保留。遷移時先把現有的每一種視覺組合都對應成 variant 或 `ui` 覆寫，所以 render 等價閘門的差異是零。視覺上的整併另外列成一個任務，並事先宣告會產生的差異，由 owner 決定。

**Tech Stack:** TypeScript、TSX、native JSX 編譯器、Vitest、現有的 debug 檢查器（`src/vite-plus/inject`）。

**Spec:** `docs/superpowers/specs/2026-12-09-nuxt-grade-dx-design.md`（4.8、4.9、4.10 節）

**前置條件：** 第 1 階段全部完成（`check:render-equivalence`、`withProp`、`$theme`、自動匯入）。

## Global Constraints

- 沿用第 1 階段的 Global Constraints。
- 每個互動元件和每一筆 `items` 都必須有明確且穩定的 `id` 和 `label`，型別要強制。ID 的常數和動態前綴維持放在 `src/config/definitions/ui-ids`。
- 事件順序、`stop_propagation`、鍵盤操作、取消和清理行為都不變。`onSelect` 和 `on_click` 收到的參數和現在相同。
- 元件不能 import host 讀取 API。只能用 `$theme` 巨集，它展開後在 render 時呼叫 `theme()`。
- 原生 tag 不能用 spread。slot 的 props 要逐一寫到原生 tag 上。
- 元件名稱一律加 `O` 前綴（`OButton`、`OSwitch`、`ODropdownMenu`、`OSelectMenu`），等同 Nuxt UI 的 `U` 前綴。`Button`、`Switch`、`Select` 已經是原生 tag 或 `gpui-base` 的匯出，編譯器會優先把它們當成 builder，第 1 階段的 `scanComponents` 也會拒絕這些名稱。
- 遷移任務的 render 等價差異必須是零。只有 Task 8 可以宣告預期差異。
- debug 專用的程式碼只能放在 `src/vite-plus/inject`，production 版不能包含 `observeComponent` 的 props 參數或 variants 回報。

## Review Focus

- **`ui` 覆寫和 variant 同時設定同一個 prop**：一律以 `ui` 為準，跟 Nuxt UI 相同。Task 1 的測試 `ui override wins over variants and app config` 負責。
- **`compoundVariants` 有多條同時命中**：依宣告順序套用，後面的覆蓋前面的。Task 1 的測試 `applies matching compound variants in order` 負責。
- **`items` 是空陣列，或分組裡有空的群組**：不渲染分隔線，也不渲染空的群組；全部為空時顯示 `empty` slot。Task 5 的測試 `renders no separators for empty groups` 負責。
- **`disabled` 的項目**：滑鼠點擊和鍵盤都不能觸發 `onSelect`，而且要顯示 disabled 樣式。Task 5 的測試 `disabled item ignores click and keyboard` 負責。
- **DevTools 的 props 預覽遇到函式、循環參照或很大的陣列**：不能讓 app 當掉；函式顯示成 `fn`，循環顯示成 `[Circular]`，陣列只預覽前 50 項。Task 7 的測試 `previews unsafe component props` 負責。

---

### Task 1: Variants runtime 和 `app.config`

**Files:**

- Create: `src/ui/runtime/variants.ts`
- Create: `src/ui/app.config.ts`
- Test: `src/test/ui/runtime/variants.test.ts`

**Interfaces:**

- Produces（`variants.ts`）：
  - `type SlotProps = Readonly<Record<string, unknown>>`
  - `type VariantsConfig<S extends string, V extends Record<string, Record<string, unknown>>> = { slots: Record<S, SlotProps>; variants?: { [K in keyof V]: { [O in keyof V[K]]: Partial<Record<S, SlotProps>> } }; compoundVariants?: ({ [K in keyof V]?: keyof V[K] | (keyof V[K])[] } & { ui: Partial<Record<S, SlotProps>> })[]; defaultVariants?: { [K in keyof V]?: keyof V[K] } }`
  - `defineVariants<S, V>(name: string, config: VariantsConfig<S, V>): Variants<S, V>`：`name` 是元件鍵，例如 `"button"`。如果 `appConfig.ui[name]` 存在，就先合併進 `config`。
  - `resolveVariants<S, V>(variants: Variants<S, V>, selection: { [K in keyof V]?: keyof V[K] }, ui?: Partial<Record<S, SlotProps>>): Readonly<Record<S, SlotProps>>`：沒有 `ui` 時，結果依 selection key 記憶化。
- Produces（`app.config.ts`）：`export const appConfig: { ui: Partial<Record<string, Partial<VariantsConfig<string, Record<string, Record<string, unknown>>>>>> }`，初始為 `{ ui: {} }`。

- [ ] **Step 1: 寫失敗的表格測試**（`test.each`，每一列都寫出完整的預期 slot 物件）：
  - `uses default variants`：沒有傳 selection → 套用 `defaultVariants`。
  - `selected variant overrides base slot props`。
  - `applies matching compound variants in order`：兩條都命中 → 後面那條的值留下。
  - `app config overrides component defaults`：`appConfig.ui.button.slots.base.h = 30` → 結果 `base.h === 30`。
  - `ui override wins over variants and app config`。
  - `memoizes per selection`：同一個 selection 呼叫兩次 → 回傳同一個物件（`toBe`）；有傳 `ui` → 每次都是新物件。
- [ ] **Step 2: 執行** `node_modules/.bin/vp test run src/test/ui/runtime/variants.test.ts`，預期 FAIL。
- [ ] **Step 3: 實作。** 合併順序是 `slots` → 每個 variant → 每條命中的 compound → `ui`，每個 slot 做淺層合併。記憶化用 `Map<string, …>`，key 是依 variant 名稱排序後串接的 `${k}=${v}`。
- [ ] **Step 4: 執行**測試，預期 PASS。
- [ ] **Step 5: Commit** `feat(ui): add variants runtime and app config`

### Task 2: 盤點現有的視覺組合

**Files:**

- Create: `docs/superpowers/plans/2026-12-09-component-inventory.md`（放盤點結果，供 Task 3–6 使用）

- [ ] **Step 1: 寫一個盤點腳本**（放 scratchpad，不進 repo）。用 `parseSync` 掃描 `src/ui` 裡每個 `<IconButton>`、`<DialogButton>`、`<ToggleSwitch>`、`<SettingsToggleSwitch>`、`<SelectionListItem>`、`<SelectTrigger>`、`<SelectList>`，以及 9 個 `*DropdownMenu` 函式（`AgentsAndUpdatesDropdownMenu`、`PortsDropdownMenu`、`WorkspaceCleanupDropdownMenu`、`StatusBarVisibilityDropdownMenu`、`StatusBarProviderUsageDropdownMenu`、`ResourceManagerActionsDropdownMenu`、`FloatingWorkspaceDropdownMenu`、`ResourceManagerDropdownMenu`、`KeepComputerAwakeDropdownMenu`）。對每個呼叫處，記錄除了 `id`、`label`、事件處理以外的 prop 名稱和值的原始碼文字。
- [ ] **Step 2: 依元件把不同的組合分組**，並為每一組命名：對應到 `variant`/`size`/`color` 的哪個值，或是需要 `ui` 覆寫。寫進盤點檔，每一組都列出它的呼叫處 `file:line`。
- [ ] **Step 3: Commit** `docs: inventory component style combinations`

### Task 3: `OButton`（合併 `IconButton` 和 `DialogButton`）

**Files:**

- Create: `src/ui/components/button.tsx`
- Delete: `src/ui/components/icon-button.tsx`、`src/ui/components/dialog-button.tsx`
- Modify: 盤點檔列出的所有呼叫處（目前 `<IconButton` 有 25 處），以及 `activeIconButtonStyle` 的呼叫處
- Modify: `src/types/generated/components.d.ts`（重新產生）
- Test: `src/test/ui/components/button.test.ts`（取代 `icon-button.test.ts`、`dialog-button.test.ts`）

**Interfaces:**

- Produces: `OButton(props: OButtonProps): NativeElement`，其中 `OButtonProps = { id: string; label: string; icon?: string | NativeElement; trailingIcon?: string | NativeElement; color?: "neutral" | "primary" | "error"; variant?: "solid" | "outline" | "soft" | "ghost" | "link"; size?: "xs" | "sm" | "md" | "lg"; square?: boolean; active?: boolean; disabled?: boolean; tooltip?: string; ui?: Partial<Record<"base" | "icon" | "label", SlotProps>>; onClick: (event: ClickEvent, cx: Context) => void; children?: NativeElement | string | null }`。顏色值透過 `$theme` 取得，對應方式以盤點檔為準。

- [ ] **Step 1: 寫失敗的表格測試**：盤點檔裡的每一組都寫成一列，`props` 用新 API，預期結果是舊 API 渲染出的 `__node`。舊 API 的結果要在刪檔前先跑一次取得，再以字面量寫進測試資料。另外加三列：`disabled` 時不能有 `cursor_pointer` 和 hover；`active` 時使用前景色當背景；`tooltip` 為空字串時不呼叫 `tooltip`。
- [ ] **Step 2: 執行**測試，預期 FAIL。
- [ ] **Step 3: 實作 `OButton`。** 用 `defineVariants("button", …)` 定義 slots：`base`（原生 `Button` 的 builder props）、`icon`、`label`。元件內把 `base` 的每個 key 明確寫到 `<Button>` 上。
- [ ] **Step 4: 執行**測試，預期 PASS。
- [ ] **Step 5: Codemod 所有呼叫處。** `onActivate` 改名為 `onClick`，`t` 刪除，平鋪的樣式 props 依盤點檔換成 `color`/`variant`/`size`，盤點檔標記為需要覆寫的就改用 `ui`。完成後執行 `grep -rnE "IconButton|DialogButton|activeIconButtonStyle|onActivate" src`，預期 0 筆。
- [ ] **Step 6: 重新產生型別**（`vpx src/vite-plus/compiler/native-jsx/component-registry.ts --write`），然後執行 `node_modules/.bin/vp check --deny-warnings` 和 `node_modules/.bin/vp test run src`，預期 PASS。
- [ ] **Step 7: 執行** `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期 0 筆差異。
- [ ] **Step 8: Commit** `refactor(ui): replace IconButton and DialogButton with a variant OButton`

### Task 4: `OSwitch`，用 `checked` 和 `onUpdateChecked`

**Files:**

- Create: `src/ui/components/switch.tsx`
- Delete: `src/ui/components/switch/toggle-switch.tsx`、`src/ui/components/switch/settings-toggle-switch.tsx`
- Modify: 盤點檔列出的所有呼叫處
- Test: `src/test/ui/components/switch.test.ts`（取代兩個舊測試）

**Interfaces:**

- Produces: `OSwitch(props: { id: string; label: string; checked: boolean; onUpdateChecked: (checked: boolean, cx: Context) => void; description?: string; size?: "sm" | "md"; disabled?: boolean; ui?: Partial<Record<"base" | "track" | "thumb" | "label" | "description", SlotProps>> }): NativeElement`。舊的 `SettingsToggleSwitch` 就是有傳 `description` 的 `OSwitch`。

- [ ] **Step 1: 寫失敗的測試**：盤點檔的每一組一列，預期結果是舊元件的 `__node`；另外加 `clicking calls onUpdateChecked with the negated value` 和 `disabled ignores clicks`。
- [ ] **Step 2: 執行**，預期 FAIL。
- [ ] **Step 3: 實作。**
- [ ] **Step 4: 執行**，預期 PASS。
- [ ] **Step 5: Codemod 呼叫處**，然後執行 `grep -rnE "ToggleSwitch|SettingsToggleSwitch" src`，預期 0 筆。
- [ ] **Step 6: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。
- [ ] **Step 7: Commit** `refactor(ui): replace toggle switches with OSwitch`

### Task 5: `ODropdownMenu` 和 `OSelectMenu`，資料用 `items` 傳入

**Files:**

- Create: `src/ui/components/dropdown-menu.tsx`
- Create: `src/ui/components/select-menu.tsx`
- Delete: `src/ui/components/select.tsx`
- Modify: 9 個 `*DropdownMenu` 函式所在的檔案（清單見 Task 2 Step 1），以及 `SelectionListItem`、`SelectionScrollArea`、`SelectTrigger`、`SelectList` 的所有呼叫處
- Test: `src/test/ui/components/dropdown-menu.test.ts`、`src/test/ui/components/select-menu.test.ts`（取代 `select.test.ts`）

**Interfaces:**

- Produces:
  - `type MenuItem = { id: string; label: string; icon?: string | NativeElement; kbds?: string[]; description?: string; color?: "neutral" | "error"; disabled?: boolean; active?: boolean; slot?: string; onSelect?: (event: ClickEvent, cx: Context) => void }`
  - `ODropdownMenu(props: { id: string; label: string; items: MenuItem[] | MenuItem[][]; open: boolean; onUpdateOpen: (open: boolean, cx: Context) => void; trigger: NativeElement; size?: "sm" | "md"; slots?: { item?: MenuSlot; itemLeading?: MenuSlot; itemTrailing?: MenuSlot; empty?: () => NativeElement } & Record<string, MenuSlot | undefined>; ui?: Partial<Record<"content" | "group" | "separator" | "item" | "itemLeading" | "itemLabel" | "itemTrailing", SlotProps>> }): NativeElement`
  - `type MenuSlot = (ctx: { item: MenuItem; index: number; active: boolean }) => NativeElement`
  - `OSelectMenu<T>(props: { id: string; label: string; items: (MenuItem & { value: T })[]; value: T; onUpdateValue: (value: T, cx: Context) => void; size?: "sm" | "md"; ui?: … }): NativeElement`
- 如果某一項設定了 `slot: "x"`，就依序查 `slots[x]`、`slots[x + "Leading"]`、`slots[x + "Trailing"]`，跟 Nuxt UI 的 `#{{ item.slot }}` 規則相同。

- [ ] **Step 1: 寫失敗的測試**：
  - 每個被取代的 `*DropdownMenu` 和 `Select*` 呼叫處各一列，預期結果是舊實作的 `__node`（取得方式同 Task 3 Step 1）。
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

### Task 6: 移除主題參數 `t`

**Files:**

- Modify: 所有還在接收或傳遞主題 `t` 的 `src/ui` 檔案（以 `grep -rnE "\bt: [A-Za-z]*Theme\b|t=\{t\}" src/ui` 為準）

- [ ] **Step 1: 把每一處 `t.<token>` 換成 `$theme.<token>`**，刪掉 `t` 參數、型別和傳遞。原本有 fallback 的（例如 `accent ?? hover`）要原樣保留。
- [ ] **Step 2: 執行** `grep -rnE "\bt: [A-Za-z]*Theme\b|t=\{t\}" src/ui`，預期 0 筆。
- [ ] **Step 3: 執行** `node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp test run src`、`node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期都 PASS，且 0 筆差異。
- [ ] **Step 4: Commit** `refactor(ui): read theme tokens through $theme instead of drilling t`

### Task 7: DevTools 元件透視

**Files:**

- Modify: `src/vite-plus/compiler/native-jsx/compile.ts`（debug 版的 `renderComponent` 把 props 交給 `observeComponent`）
- Modify: `src/vite-plus/inject/entries/debug.ts:560-566`（`observeComponent(name, sourceId, fn, props)`）
- Modify: `src/vite-plus/inject/observability/component-tree.ts`（`markComponent` 記錄 props 預覽和來源標記）
- Modify: `src/ui/runtime/variants.ts`（新增 `observeVariants` hook，預設什麼都不做；debug 入口會換成實際的回報函式）
- Modify: `src/vite-plus/inject/devtools/devtools-model.ts`、`devtools-view.tsx`（新增 Props、Variants、Items、Slots 面板和 Registry 分頁）
- Modify: `src/vite-plus/inject/devtools/devtools-remote.ts`（新增 `openInEditor` 指令）
- Modify: `src/vite-plus/tasks/deploy/verify-profile.ts`（production 不能出現 `observeVariants` 回報和 `openInEditor`）
- Test: `src/test/vite-plus/native-jsx/compile.test.ts`、`src/test/vite-plus/inject/observability/component-tree.test.ts`、`src/test/vite-plus/inject/devtools/devtools-model.test.ts`

**Interfaces:**

- Produces: `type ComponentInspection = { name: string; sourceId: string; props: ValuePreview; provenance: Record<string, "passed" | "default" | "app.config" | "ui">; variants?: { selection: Record<string, string>; compounds: number[]; slots: Record<string, ValuePreview> }; items?: ValuePreview; slots?: Record<string, string> }`，掛在元件樹的節點上。
- Produces: devtools 指令 `openInEditor(sourceId: string)`。它用 `herdr` 的 `exec("code", ["-g", "<abs file>:<line>:<col>"])` 開啟檔案，編輯器指令可由 debug 設定 `devtools.editor` 覆寫，預設是 `code`。

- [ ] **Step 1: 寫失敗的編譯測試**：debug 版的 `<OButton id="a" size="sm" />` 輸出為 `observeComponent("OButton", "<sourceId>", OButton, { id: "a", size: "sm" })({ id: "a", size: "sm" })`，props 物件只建立一次並重複使用（可以用暫存變數）。production 版的輸出不變。
- [ ] **Step 2: 寫失敗的元件樹測試**：
  - `records passed props with provenance`：傳入的 key 標記為 `passed`，元件預設值標記為 `default`。
  - `records resolved variants`：`resolveVariants` 回報的 selection 和 slots 有出現在節點上。
  - `previews unsafe component props`：函式顯示為 `fn`，循環參照顯示為 `[Circular]`，長度 200 的陣列只預覽 50 項並註明總數。
- [ ] **Step 3: 寫失敗的 devtools model 測試**：選取元件節點後，Props、Variants、Items、Slots 四個面板的資料正確；Registry 分頁列出元件名稱、檔案和使用次數，使用次數依元件樹計算。
- [ ] **Step 4: 執行**這三個測試檔，預期 FAIL。
- [ ] **Step 5: 實作**，讓三個測試檔通過。現有的 prop override 機制擴充到元件 props：改了值之後重新渲染，元件會收到覆寫後的 props。
- [ ] **Step 6: 執行** `node_modules/.bin/vp run build && node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`，預期 PASS，而且 `verify-profile` 確認 production 版沒有這些程式碼。
- [ ] **Step 7: 手動驗收。** 用 `HERDR_APP_HOME` 指向隔離的 home 執行 `vp run apply:debug`，開啟 DevTools，用 Pick 選一個 bottom-ports 的按鈕。確認 Props 面板顯示 `variant`、`size` 和來源標記，按「在編輯器開啟」能跳到呼叫處的行號。
- [ ] **Step 8: Commit** `feat(devtools): inspect component props, variants, items and slots`

### Task 8: 視覺整併提案（需要 owner 決定）

**Files:**

- Modify: `docs/superpowers/plans/2026-12-09-component-inventory.md`

- [ ] **Step 1: 從盤點檔找出只差一點點的組合**，例如尺寸只差 1 px、圓角不同的幽靈按鈕。為每一組提出要合併到哪個 variant，並列出所有受影響的呼叫處。
- [ ] **Step 2: 對每個提案執行** `check:render-equivalence --base HEAD --expect <role>`，把會產生的差異寫進盤點檔。
- [ ] **Step 3: 停下來交給 owner。** 只有 owner 核准的提案才實作，每個提案一個 commit，commit 訊息列出預期差異。

### Task 9: 收尾驗證

- [ ] **Step 1: 執行完整檢查**，每一項都要 PASS：`node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp run check:config`、`node_modules/.bin/vp run check:ui-ids`、`node_modules/.bin/vp run check:architecture`、`node_modules/.bin/vp run check:herdr-types`、`node_modules/.bin/vp test run src --coverage`、`node_modules/.bin/vp test run .github/scripts`、`node_modules/.bin/vp run build`、`node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`，以及 `node_modules/.bin/vp run check:render-equivalence --base <第 2 階段開始時的 commit>`（預期 0 筆差異，Task 8 核准的項目除外）。
- [ ] **Step 2: 在 PR 描述記錄** `main.js` 在第 2 階段前後的 bytes、`src/ui` 的總行數、import 總行數，以及被刪掉的元件 API 數量。
