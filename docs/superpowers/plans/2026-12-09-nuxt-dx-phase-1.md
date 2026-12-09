# Nuxt 等級 DX 第 1 階段實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 先建立零風險的 render 等價閘門，再把 runtime 開銷移到編譯期（`withProp`、`$theme`、移除 `themeColor`），並加上 Nuxt 式的元件自動匯入和 `vp run dev`。

**Architecture:** 所有改動都在現有的 native JSX 編譯器（`src/vite-plus/compiler/native-jsx/`）和建置任務（`src/vite-plus/tasks/`）裡完成，不改 Herdr host。每個任務都必須讓 `check:render-equivalence` 的差異為零，或只出現該任務事先宣告的差異。

**Tech Stack:** TypeScript、TSX、magic-string、`vite-plus`（`vp`、`vpx`）、Vitest。

**Spec:** `docs/superpowers/specs/2026-12-09-nuxt-grade-dx-design.md`

## Global Constraints

- 所有指令都用本 worktree 的 `node_modules/.bin/vp`，不用全域的 `vp`。
- `src/` 內的 import 一律用 `@/`。不加程式碼註解，不加測試框架，不加 golden 或 snapshot 檔。
- 不改 Herdr host，必須能在原版 Herdr.app 上執行。pinned 的 API 在 `src/types/herdr/release.json`（0.1.21）。
- 保存的資料和 key、host 指令、layout 和 mod 身分、UI ID 都不能變。
- 主題 token 必須在 render 時讀取，不能在編譯期換成 hex。
- 合法的主題 token：`background canvas chrome surface popover raised hover selected border input foreground muted dim accent accent_foreground solid solid_foreground selection working blocked done idle unknown ansi0 … ansi15`。
- production bundle 不能包含 `$theme`、`observeComponent` 或 dev 程式碼。
- 每個任務一個 commit。commit 訊息最後加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。
- 「不要改測試來讓它通過」：等價閘門出現非預期差異時，停下來查原因。

## Review Focus

- **區域變數和元件同名**（例如參數叫 `IconButton`）：自動匯入不能覆蓋它。Task 5 的測試 `keeps a locally bound component name` 負責。
- **兩個元件匯出同一個名字**：`prepare` 必須失敗並列出兩個檔案，不能默默選一個。Task 5 的測試 `rejects duplicate component names` 負責。
- **在只有運算式的箭頭函式裡用 `$theme`**（`const row = () => <div bg={$theme.raised} />`）：輸出必須仍然是合法的 JS，而且每次呼叫都重新讀取 `theme()`。Task 3 的測試 `hoists theme read into an expression-bodied arrow` 負責。
- **同一個函式裡有好幾個巢狀函式都用 `$theme`**：每個函式各自讀一次，不能共用外層的快取。Task 3 的測試 `reads theme once per enclosing function` 負責。
- **dev 迴圈中途 build 失敗，或同時有多次存檔**：不能 apply 到一半的結果，build 進行中的存檔只能排一次重建。Task 6 的測試 `coalesces saves during a running build` 和 `skips apply when build fails` 負責。

---

### Task 1: Render 等價閘門

**Files:**

- Create: `src/test/ui/role-render-trees.test.ts`
- Create: `src/vite-plus/tasks/check/render-equivalence.ts`
- Modify: `vite.config.ts`（新增 run task `check:render-equivalence`）
- Test: `src/test/vite-plus/render-equivalence.test.ts`

**Interfaces:**

- Produces: `renderRoleTrees(): Record<string, unknown>`（匯出自 `src/test/ui/role-render-trees.test.ts`）。對 `src/ui/runtime/native-orca.ts` roles 表裡的每個 role，建立 `Orca`，用該 role 的 fixture 呼叫 `init`，再呼叫 `render`，回傳 recording proxy 的 `__node` 樹。
- Produces: `ROLE_FIXTURES: Record<string, { props: Record<string, unknown>; host: Record<string, unknown>; minNodes: number } | { uncovered: string }>`（同一個檔案）。每個 role 的 props 和 host 狀態要從它現有的測試複製過來，讓 overlay 和選單在打開的狀態下渲染。做不到的 role 寫成 `{ uncovered: "<原因>" }`，CLI 每次執行都會列出這些 role。
- Produces: `diffTrees(base: Record<string, unknown>, head: Record<string, unknown>): { role: string; path: string; base: unknown; head: unknown }[]`（在 `render-equivalence.ts`）。
- Produces: CLI `vpx src/vite-plus/tasks/check/render-equivalence.ts --base <ref> [--expect <role>]…`。沒有非預期差異時 exit 0，有就印出差異並 exit 1。

- [ ] **Step 1: 寫 `diffTrees` 的失敗測試**，用 `test.each` 列出：完全相同 → `[]`；某個 role 多一個 `["px",[4]]` 呼叫 → 一筆差異，`path` 指到該呼叫；base 少一個 role → 一筆差異，`path` 為 `""`。
- [ ] **Step 2: 執行** `node_modules/.bin/vp test run src/test/vite-plus/render-equivalence.test.ts`，預期 FAIL（找不到模組）。
- [ ] **Step 3: 實作 `diffTrees`**：對兩邊做結構遞迴比對，`path` 用 `c[3].a[0]` 這種格式。
- [ ] **Step 4: 寫 `role-render-trees.test.ts`。** 用 `src/test/support/agent-config-test-host.ts` 的方式啟用 recording 模式，讓 `element()` 回傳 `recordedElement`。用 `vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") })` 固定時間和計時器，並用 `vi.spyOn(Math, "random").mockReturnValue(0.5)` 固定亂數，避免 spinner 和時間戳造成假差異。每個 role 一列 `test.each`：有 fixture 的 role 斷言節點數 `>= minNodes`，而且結果不是字串 `"Orca: missing or unknown View role"`；`uncovered` 的 role 斷言原因不是空字串。設定了環境變數 `ORCA_RENDER_TREES_OUT` 時，把 `renderRoleTrees()` 的結果用 `JSON.stringify` 寫到該路徑。
- [ ] **Step 5: 實作 CLI。** 用 `git worktree add --detach <tmp> <base>` 建立 base，把 head 的 `role-render-trees.test.ts` 複製進去（base 可能還沒有這個檔），再在 base 執行 `node_modules/.bin/vp install --frozen-lockfile`（不能把 `node_modules` 用 symlink 指向 head）。兩邊各執行 `ORCA_RENDER_TREES_OUT=<file> node_modules/.bin/vp test run src/test/ui/role-render-trees.test.ts`，然後 `diffTrees`。最後用 `git worktree remove --force` 清掉。
- [ ] **Step 6: 執行** `node_modules/.bin/vp test run src/test/vite-plus/render-equivalence.test.ts src/test/ui/role-render-trees.test.ts`，預期 PASS。執行 `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期 0 筆差異。
- [ ] **Step 7: Commit** `test: add role render equivalence gate`

### Task 2: 用 `withProp` 取代可選 prop 的 IIFE

**Files:**

- Modify: `src/vite-plus/compiler/native-jsx/compile.ts:249`
- Modify: `src/vite-plus/compiler/native-jsx/runtime.ts`
- Test: `src/test/vite-plus/native-jsx/compile.test.ts`

**Interfaces:**

- Produces: `withProp<T extends object>(el: T, method: string, value: unknown): T`，匯出自 `@/vite-plus/compiler/native-jsx/runtime`。`value === undefined` 時回傳 `el`，否則回傳 `el[method](value)`。

- [ ] **Step 1: 修改 `compile.test.ts` 裡現有的三列**（`evaluates a computed prop once…`、`evaluates a called prop value once`、`guards a dynamic prop against undefined`），預期輸出改成 `import { div } from "gpui-kit"; import { withProp } from "@/vite-plus/compiler/native-jsx/runtime"; const el = withProp(div(), "px", f());`（import 順序以 `applyImports` 的實際順序為準）。再加一列：字面量 `px={4}` 仍然輸出 `.px(4)`，不經過 `withProp`。
- [ ] **Step 2: 執行** `node_modules/.bin/vp test run src/test/vite-plus/native-jsx/compile.test.ts`，預期這幾列 FAIL。
- [ ] **Step 3: 實作。** 在 `runtime.ts` 加上 `withProp`；把 `compile.ts:249` 的輸出改成 `withProp(${expression}, "${method}", ${argument})`，並呼叫 `addImport(ctx, RUNTIME_MODULE, "withProp")`。
- [ ] **Step 4: 執行** `node_modules/.bin/vp test run src`，預期 PASS。
- [ ] **Step 5: 等價和預算。** 執行 `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期 0 筆差異（recording proxy 記錄到的呼叫跟之前完全相同）。執行 `node_modules/.bin/vp run build`，記錄 `dist/mods/orca/main.js` 的 bytes。原本是 908,631。壓縮後每處約從 `((e,t)=>t===void 0?e:e.m(t))(X,Y)` 變成 `Q(X,"m",Y)`，大約省 23 bytes，568 處約 13 KB，所以預期至少少 12,000 bytes。如果沒有少，停下來查原因。
- [ ] **Step 6: 執行** `node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`，預期 PASS。
- [ ] **Step 7: Commit** `perf(native-jsx): lower optional props through withProp`，訊息寫上 bundle 的前後 bytes。

### Task 3: `$theme` 編譯期巨集

**Files:**

- Create: `src/vite-plus/compiler/native-jsx/theme-tokens.ts`
- Create: `src/types/generated/theme-macro.d.ts`（`src/types/herdr/` 是 `check:herdr-types` 保護的 host 快照，不能放這裡）
- Modify: `src/vite-plus/compiler/native-jsx/compile.ts`（新的診斷規則 `theme-token`；改寫 `$theme.<token>`）
- Modify: `src/vite-plus/compiler/native-jsx/plugin.ts:83-84`（`theme-token` 跟 `spread` 一樣會讓 build 失敗；transform 的 filter 加上 `src/**/*.ts`，只要 `.ts` 檔出現 `$theme` 就報錯）
- Modify: `src/vite-plus/tasks/deploy/verify-profile.ts`（production 不能出現 `$theme`）
- Test: `src/test/vite-plus/native-jsx/compile.test.ts`、`src/test/vite-plus/native-jsx/diagnostics.test.ts`

**Interfaces:**

- Produces: `THEME_TOKENS: ReadonlySet<string>`（`theme-tokens.ts`），內容就是 Global Constraints 裡的清單。
- Produces: 全域宣告 `declare const $theme: Readonly<Record<ThemeToken, import("gpui-kit").Color>>` 和 `type ThemeToken`（`theme-macro.d.ts`）。
- Produces: `NativeJsxDiagnostic["rule"]` 新增 `"theme-token"`。

- [ ] **Step 1: 寫失敗的表格測試**（`compile.test.ts`）：
  - `rewrites a theme token`：`function f() { return <div bg={$theme.raised} />; }` → 加上 `import { theme as __orcaTheme } from "herdr"`，函式開頭插入 `const __theme = __orcaTheme();`，prop 變成 `.bg(__theme.raised)`。
  - `hoists theme read into an expression-bodied arrow`：`const f = () => <div bg={$theme.raised} />;` → `const f = () => { const __theme = __orcaTheme(); return div().bg(__theme.raised); };`
  - `reads theme once per enclosing function`：外層和內層函式都用 `$theme` → 兩個函式各有一行 `const __theme = __orcaTheme();`，而且外層只有一行。
  - `rewrites theme tokens outside JSX`：`const c = () => $theme.muted;` 也會改寫。
  - `ignores a local named theme`：`function f(theme) { return <div bg={$theme.raised} />; }` → 仍然呼叫 `__orcaTheme()`，不會呼叫參數 `theme`。
  - `keeps an existing herdr theme import`：檔案已經 `import { theme } from "herdr"` 時，另外加上 `theme as __orcaTheme`，原本的 `theme` 不變。
- [ ] **Step 2: 寫失敗的診斷測試**（`diagnostics.test.ts`）：`$theme.raisd` → `theme-token` 規則，訊息包含 `raisd`；單獨使用 `$theme`（例如 `const t = $theme;`）→ `theme-token`；`$theme[name]` → `theme-token`；`.ts` 檔裡出現 `$theme.raised` → `theme-token`，訊息說明只能在 `.tsx` 使用。
- [ ] **Step 3: 執行**這兩個測試檔，預期 FAIL。
- [ ] **Step 4: 實作。** 遍歷 AST 時收集所有 `MemberExpression`：object 是 `$theme`、非 computed、property 在 `THEME_TOKENS` 裡。改寫成 `__theme.<token>`，在最近的外層函式本體開頭插入一次 `const __theme = __orcaTheme();`，並用 `addImport(ctx, "herdr", "theme as __orcaTheme")`。外層是只有運算式的箭頭函式時，就把本體改成 `{ const __theme = __orcaTheme(); return (<原運算式>); }`。不在任何函式裡（模組頂層）也報 `theme-token`，因為頂層讀到的會是固定值。
- [ ] **Step 5: 在 `plugin.ts` 讓 `theme-token` 跟 `spread` 一樣呼叫 `this.error`。在 `verify-profile.ts` 加一條規則：production 輸出裡出現 `$theme` 就失敗。**
- [ ] **Step 6: 執行** `node_modules/.bin/vp test run src` 和 `node_modules/.bin/vp check --deny-warnings`，預期 PASS。
- [ ] **Step 7: 試點遷移。** 在 `src/ui/regions/bottom-ports/native-bottom-ports.tsx` 刪除 `portTheme()`（第 155-169 行），每個 `t.<token>` 都改成 `$theme.<token>`。`accent` 原本會在沒有值時改用 `hover`（`raw.accent ?? raw.hover`），這個 fallback 要保留成 `$theme.accent ?? $theme.hover`。這個檔案若有 `t` 參數只用來傳主題，就一起刪掉。
- [ ] **Step 8: 執行** `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期 0 筆差異（stub 的主題值相同）。
- [ ] **Step 9: Commit** `feat(native-jsx): add the $theme compile-time macro`

### Task 4: 移除 `themeColor`

**Files:**

- Modify: 所有呼叫 `themeColor(` 的檔案（目前 492 處，以 `grep -rl "themeColor(" src` 為準）
- Modify: `src/ui/runtime/theme-color.ts`（刪掉 `themeColor`，保留 `fadeColor`）
- Test: 現有測試，以及等價閘門

- [ ] **Step 1: 寫 codemod**（放在 scratchpad，不進 repo）：用 `parseSync` 把每個 `themeColor(<expr>)` 換成 `<expr>`。換完後若 TypeScript 回報型別不是 `Color`，就改成 `(<expr> as Color)`。如果 `<expr>` 是 `theme().<token>` 或 `raw.<token>` 這類主題讀取，而且位置在 `.tsx` 檔的函式內，就改成 `$theme.<token>`。`.ts` 檔一律只拿掉 `themeColor`，不能產生 `$theme`。
- [ ] **Step 2: 執行 codemod，然後** `grep -rn "themeColor" src`，預期只剩 `theme-color.ts` 和它的測試。接著刪除 `themeColor` 和對應的測試列。
- [ ] **Step 3: 執行** `node_modules/.bin/vp check --deny-warnings` 和 `node_modules/.bin/vp test run src`，預期 PASS。
- [ ] **Step 4: 執行** `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期 0 筆差異。執行 `node_modules/.bin/vp run build`，記錄 bytes，預期比 Task 3 之後少。
- [ ] **Step 5: Commit** `refactor(ui): erase the identity themeColor helper`

### Task 5: 元件自動匯入和產生的型別

**Files:**

- Create: `src/vite-plus/compiler/native-jsx/component-registry.ts`
- Create: `src/types/generated/components.d.ts`（產生的檔案，進 Git）
- Modify: `src/vite-plus/compiler/native-jsx/compile.ts`（`NativeJsxOptions` 新增 `components`；`renderComponent` 注入 import）
- Modify: `src/vite-plus/compiler/native-jsx/plugin.ts`（`buildStart` 掃描登錄表）
- Modify: `vite.config.ts`（新增 run task `prepare`）
- Test: `src/test/vite-plus/native-jsx/component-registry.test.ts`、`src/test/vite-plus/native-jsx/compile.test.ts`

**Interfaces:**

- Produces: `scanComponents(root: string): ReadonlyMap<string, string>`：把 `src/ui/components/**/*.tsx` 裡每個 `export function <PascalCase>` 對應到 `@/ui/components/<path 不含副檔名>`。同名出現兩次就丟出 `Error`，訊息包含兩個檔案路徑。名稱跟 `NATIVE_TAGS`（`src/vite-plus/config/native-tags.ts`）或 `gpui-base`、`gpui-kit` 的匯出重複時（例如 `Button`、`Switch`、`Select`）也丟出 `Error`，因為編譯器會優先把原生 tag 當成 builder。
- Produces: 新的診斷規則 `component-reference`：如果檔案在 JSX 以外（例如 `IconButton({…})`、當成值傳遞）參照登錄表裡的名稱，卻沒有 import，就報錯並讓 build 失敗。全域型別宣告會讓這種寫法通過 `vp check`，但自動匯入只處理 JSX tag，所以必須在編譯期擋下來。
- Produces: `renderComponentTypes(components: ReadonlyMap<string, string>): string`：產生 `export {}; declare global { const IconButton: typeof import("@/ui/components/icon-button")["IconButton"]; … }`，依名稱排序。
- Produces: CLI `vpx src/vite-plus/compiler/native-jsx/component-registry.ts --write|--check`；`--check` 在檔案過期時 exit 1。
- Produces: `NativeJsxOptions.components: ReadonlyMap<string, string>`。

- [ ] **Step 1: 寫失敗的測試**（`component-registry.test.ts`，用暫存資料夾當 fixture）：
  - `maps exported PascalCase functions`：`icon-button.tsx` 匯出 `IconButton` 和 `activeIconButtonStyle` → 只有 `IconButton`。
  - `includes nested folders`：`switch/toggle-switch.tsx` → `@/ui/components/switch/toggle-switch`。
  - `rejects duplicate component names`：兩個檔案都匯出 `Row` → 丟出錯誤，訊息含兩個路徑。
  - `rejects a name owned by a native tag`：匯出 `Button` → 丟出錯誤，訊息含 `Button` 和檔案路徑。
  - `renders sorted global declarations`：檢查 `renderComponentTypes` 的完整輸出字串。
  - `keeps the committed declaration file current`：`renderComponentTypes(scanComponents(repoRoot))` 等於 `src/types/generated/components.d.ts` 的內容。
- [ ] **Step 2: 寫失敗的編譯測試**（`compile.test.ts`，傳入 `components: new Map([["IconButton", "@/ui/components/icon-button"]])`）：
  - `auto-imports a registered component`：`const el = <IconButton id="a" />;` → 加上 `import { IconButton } from "@/ui/components/icon-button";`。
  - `keeps an explicit component import`：已經 import 時不重複。
  - `keeps a locally bound component name`：`function f(IconButton) { return <IconButton />; }` 和模組裡自己定義的 `IconButton` 都不注入。
  - `leaves unknown components untouched`：`<Missing />` 不注入，也不新增診斷。
  - `reports a non-JSX reference to a registered component`：沒有 import，卻寫 `const b = IconButton({ id: "a" });` → `component-reference` 診斷；有 import 時沒有診斷。
- [ ] **Step 3: 執行**這兩個測試檔，預期 FAIL。
- [ ] **Step 4: 實作。** `scanComponents` 用 `parseSync` 找出匯出的函式宣告。在 `renderComponent` 裡，名稱不含 `.`，而且不在 `ctx.moduleNames` 和外層函式的參數或區域宣告裡，而且在 `ctx.options.components` 裡時，就呼叫 `addImport(ctx, module, name)`。現有的 `boundNames` 只處理頂層，所以要新增一個函式，檢查從該 JSX 節點往外到模組的每一層作用域。`plugin.ts` 在 `buildStart` 呼叫一次 `scanComponents(root)`。debug 版的 `observeComponent` 包裝不變。
- [ ] **Step 5: 產生型別檔：** `vpx src/vite-plus/compiler/native-jsx/component-registry.ts --write`。在 `vite.config.ts` 加上 `prepare` task 執行同一個指令。
- [ ] **Step 6: 執行** `node_modules/.bin/vp test run src` 和 `node_modules/.bin/vp check --deny-warnings`，預期 PASS。
- [ ] **Step 7: 讓工具看得到自動匯入的依賴。** `src/vite-plus/tasks/check/architecture-contract.ts:137` 和 `src/vite-plus/tasks/discovery/ui-index.ts` 都從 `ImportDeclaration` 建立依賴邊。兩者都要改成：遇到 JSX tag 名稱在登錄表裡、而且檔案沒有 import 時，用 `scanComponents` 的結果補上一條依賴邊。各加一列測試：沒有 import 的 `<IconButton>` 仍然出現在依賴裡。這一步必須在 codemod 之前完成。
- [ ] **Step 8: Codemod。** 刪掉 `src/ui` 中登錄表元件的 import 指定項，但只有在該檔案裡這個名稱的每一個參照都是 JSX tag 時才刪。只要有一處非 JSX 參照，就保留 import。同一行 import 裡還有其他名稱（例如 `activeIconButtonStyle`）時，只刪元件名。完成後執行 `grep -rnE "import \{[^}]*\b(IconButton|DialogButton|SelectionListItem|SelectionScrollArea|SelectTrigger|SelectList|ToggleSwitch|SettingsToggleSwitch)\b" src/ui`，預期只剩 Step 8 保留的檔案，而且每一筆都有非 JSX 參照。
- [ ] **Step 9: 執行** `node_modules/.bin/vp run check:render-equivalence --base HEAD`，預期 0 筆差異。再執行 `node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx` 和 `node_modules/.bin/vp run check:architecture`，預期 PASS。
- [ ] **Step 10: Commit** `feat(native-jsx): auto-import components from src/ui/components`

### Task 6: `vp run dev`

**Files:**

- Create: `src/vite-plus/tasks/dev/dev.ts`
- Modify: `vite.config.ts`（新增 run task `dev`，`cache: false`）
- Modify: `README.md`（開發段落加一行 `vp run dev`）
- Test: `src/test/vite-plus/tasks/dev.test.ts`

**Interfaces:**

- Consumes: `build(profile: BuildProfile): Promise<void>`（`src/vite-plus/tasks/deploy/build.ts:89`），以及 apply 的 `--profile debug` 進入點（`src/vite-plus/tasks/deploy/apply.ts`）。
- Produces: `createRebuildQueue(rebuild: () => Promise<boolean>, apply: () => Promise<void>, delayMs: number): { notify(path: string): void; idle(): Promise<void> }`。在 `delayMs` 內的多次通知合併成一次重建；重建進行中收到通知，只在結束後再排一次；`rebuild` 回傳 `false` 時不呼叫 `apply`。
- Produces: `isWatchedPath(path: string): boolean`：`.ts`、`.tsx`、`.json`、`.svg` 回傳 `true`；`src/types/generated/`、`.vite/`、`dist/`、`node_modules/` 和測試檔回傳 `false`。

- [ ] **Step 1: 寫失敗的測試**（使用 fake timers）：
  - `coalesces saves within the debounce window`：150 ms 內通知 3 次 → `rebuild` 只呼叫 1 次。
  - `coalesces saves during a running build`：重建進行中通知 5 次 → 結束後再重建剛好 1 次。
  - `skips apply when build fails`：`rebuild` 回傳 `false` → `apply` 沒有被呼叫。
  - `isWatchedPath` 用 `test.each` 列出上面每一種路徑和預期結果。
- [ ] **Step 2: 執行** `node_modules/.bin/vp test run src/test/vite-plus/tasks/dev.test.ts`，預期 FAIL。
- [ ] **Step 3: 實作。** `createRebuildQueue` 用 `setTimeout` 和一個 `running` 旗標。主程式執行順序：先跑一次 `prepare`，再 `build("debug")`，然後 apply debug，接著用 `fs.watch("src", { recursive: true })` 監看 `isWatchedPath` 為真的檔案。`rebuild` 先跑 `prepare`，再跑 `build("debug")`，丟出例外時印出錯誤並回傳 `false`。apply 用 `spawnSync` 執行 `vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/apply.ts --profile debug`，沿用 `HERDR_APP_HOME`。每次 apply 印出一行 JSON：`{"event":"applied","ms":<從存檔到 apply 完成的毫秒數>}`。
- [ ] **Step 4: 執行** `node_modules/.bin/vp test run src`，預期 PASS。
- [ ] **Step 5: 手動驗收（用隔離的 home）。** 建立 `mkdir -p /tmp/orca-dev-home/mods /tmp/orca-dev-home/layouts`，執行 `HERDR_APP_HOME=/tmp/orca-dev-home node_modules/.bin/vp run dev`。修改 `src/ui/regions/bottom-ports/ports-copy.ts` 的一個字串，確認印出 `applied`，並記錄 `ms`。如果 Herdr 開著這個 home，執行 `herdr-app status`，確認一次 apply 只觸發一次 mod 重載。如果觸發了多次，就把 apply 改成最後才寫 `main.js`，並加一列測試。把這個字串改壞成語法錯誤，確認沒有 apply，而且錯誤有印出來。最後還原檔案。把量到的數字寫進 commit 訊息。存檔到畫面更新的延遲需要在 Herdr 開著這個 home 時量測；若當下無法開啟，就在 commit 訊息註明「未量測」。
- [ ] **Step 6: Commit** `feat(tasks): add vp run dev watch, build and apply loop`

### Task 7: 收尾驗證

- [ ] **Step 1: 執行完整檢查**，每一項都要 PASS：`node_modules/.bin/vp check --deny-warnings`、`node_modules/.bin/vp run check:config`、`node_modules/.bin/vp run check:ui-ids`、`node_modules/.bin/vp run check:architecture`、`node_modules/.bin/vp run check:herdr-types`、`node_modules/.bin/vp test run src --coverage`、`node_modules/.bin/vp test run .github/scripts`、`node_modules/.bin/vp run build`、`node_modules/.bin/vp run build:debug && node_modules/.bin/vp run check:native-jsx`、`node_modules/.bin/vp run check:render-equivalence --base origin/develop`（預期 0 筆差異）。
- [ ] **Step 2: 在 PR 描述記錄** `main.js` 在 Task 1 之前與 Task 7 之後的 bytes，以及 Task 6 量到的迴圈時間。
