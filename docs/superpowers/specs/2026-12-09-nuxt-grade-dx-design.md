# Nuxt 等級開發體驗：設計規格

日期：2026-12-09（2026-12-10 依 owner 回饋修訂）
狀態：草案，等待 owner 審閱
實作計畫：`docs/superpowers/plans/2026-12-09-nuxt-dx-phase-1.md`、`docs/superpowers/plans/2026-12-09-nuxt-dx-phase-2.md`
相關 issue：#90（Type-safe Native StyleSheets with Build-time GPUI Lowering）、#82（Compliant Declarative UI Architecture）

## 1. 一句話

Orca 的 UI 要像 Nuxt 加 Nuxt UI 一樣好寫，分成三部分：

- **樣式和主題**：用一套有組織的分層管理，依序是主題 token、`app.config`、元件旁邊的 `*.styles.ts`、實例的 `ui` prop。靜態樣式在 build 時直接降成 GPUI 方法鏈。
- **資料管理**：比照 Nuxt UI，清單用 `items` 傳入，輸入框用 `v-model` 式的綁定，表單用 `state`、`validate`、`onSubmit`，共用狀態用型別化的 `useState`。
- **開發工具**：存檔後自動套用；DevTools 看得到每個元件收到的資料，以及每個樣式值是哪一層設定的。

元件一律明確 import，不做自動匯入（owner 2026-12-10 決定）。能在編譯期完成的工作都交給編譯器。

## 2. 現況證據（2026-12-09 量測，程式碼以 `develop` @ `61785d2f` 為主，部分 build 數字在相近的 `fix/simply-v2` 上量測）

| 項目                                                      | 數字                                                                                | 來源                                                      |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `src/ui` 的 `.tsx` 檔                                     | 99 個，共 40,979 行                                                                 | `find src/ui -name '*.tsx'`                               |
| `ui-settings` 常數                                        | 1,138 個，分在 55 個檔案                                                            | `src/config/ui-settings`                                  |
| `ui-ids` 常數                                             | 548 個，分在 39 個檔案                                                              | `src/config/definitions/ui-ids`                           |
| `themeColor(...)` 呼叫                                    | 492 次，但 runtime 只是 identity cast                                               | `src/ui/runtime/theme-color.ts:3-5`                       |
| 手動傳 `t={t}` 主題                                       | 47 處；`t:` 主題型別參數約 556 處；另有各畫面自己的主題轉接函式，例如 `portTheme()` | grep、`native-bottom-ports.tsx:155-169`                   |
| `IconButton` 的平鋪選項                                   | 18 個，加上 `id, label, icon, children`                                             | `src/ui/components/icon-button.tsx:29-53`                 |
| 各自手寫的下拉選單                                        | 9 個 `*DropdownMenu` 函式                                                           | `src/ui/regions/**`                                       |
| 直接 `setShared(` 的 UI 呼叫                              | 120 處，key 是字串常數，讀取端各自檢查型別                                          | grep                                                      |
| `InputState` 的手動管理                                   | 71 處參照；每個 View 自己註冊 change、submit、focus、blur                           | 例如 `native-worktree-dialog.tsx:193-212`                 |
| production bundle                                         | `dist/mods/orca/main.js` 908,631 bytes，一個檔                                      | `vp run build`                                            |
| 可選 prop 的 IIFE 包裝 `((e,t)=>t===void 0?e:e.px(t))(…)` | 568 個，共 19,661 bytes；每次 render 都建立一個 closure                             | bundle regex                                              |
| `vp run build` / `build:debug`                            | 7.7–10.1 秒 / 19.1 秒                                                               | `/usr/bin/time`                                           |
| `vp run apply`（隔離的 `HERDR_APP_HOME`）                 | 第一次 1.9 秒複製 211 檔；沒變更時 1.3 秒複製 0 檔                                  | `/usr/bin/time`                                           |
| Herdr mod 熱重載                                          | 「Saving any file reloads every copy in place」；壞掉的存檔會保留舊版               | `~/.config/herdr-app/AGENTS.md:85, 1145`                  |
| watch / dev server                                        | 沒有。唯一的 watcher 是 DevTools 橋接，每 300 ms 節流                               | `src/vite-plus/inject/devtools/devtools-bridge.ts:10,157` |
| DevTools 對元件的了解                                     | 只有名稱和來源；`observeComponent` 沒有收到 props                                   | `src/vite-plus/inject/entries/debug.ts:560-566`           |

編譯器現況：JSX 已經在編譯期變成 builder 鏈，例如 `<v_flex gap={8} px={2} />` 變成 `v_flex().gap(8).px(2)`（`src/test/vite-plus/native-jsx/compile.test.ts:37-52`）。production 版沒有 runtime 的 props 解析器。所以不需要重寫編譯器，只要補上缺少的那幾層。

## 3. Nuxt / Nuxt UI 對照表

| 功能          | Nuxt / Nuxt UI                                                                       | Orca 現況                                              | 目標                                                                     |
| ------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| 元件主題      | 每個元件有 `slots`、`variants`、`compoundVariants`、`defaultVariants`                | 樣式散落在元件參數和各畫面的主題轉接函式裡             | 元件旁邊放 `*.styles.ts`，用 `defineStyles` 定義相同結構（issue #90）    |
| 全域覆寫      | `app.config.ts` 的 `ui.<component>`                                                  | 沒有                                                   | `src/ui/app.config.ts` 的 `ui.<component>`                               |
| 實例覆寫      | `ui` prop，優先權最高                                                                | 每個元件自己定義的平鋪 props                           | `ui` prop，以 slot 為單位合併                                            |
| 語意化 props  | `color`、`variant`、`size`                                                           | `bg`、`hoverBg`、`hoverFg`、`textSize`、`radius`……     | `color`、`variant`、`size`                                               |
| 主題 token    | CSS 變數，例如 `--ui-primary`                                                        | `theme()` 回傳的顏色名稱，再用 `t` 一路傳下去          | 樣式表裡寫 token 字串；JSX 裡寫 `$theme.<token>`；兩者都在 render 時讀取 |
| 清單資料      | `items`，分組用 `Item[][]`，每項有 `label`、`icon`、`kbds`、`onSelect`               | 9 個手寫選單                                           | `ODropdownMenu`、`OSelectMenu` 的 `items`                                |
| 自訂內容      | slots：`#item-leading`、`#item-trailing`、依 `item.slot` 命名                        | 沒有                                                   | render-prop 形式的 `slots`                                               |
| 輸入綁定      | `v-model`                                                                            | 每個 View 手動管理 `InputState`                        | `defineModel` 加 `<OInput model={…}>`                                    |
| 表單          | `UForm` 的 `state`、`validate`、`@submit`；`UFormField` 的 `name`、`label`、錯誤訊息 | 每個對話框自己管理文字、錯誤和忙碌狀態                 | `defineForm` 加 `OForm`、`OFormField`                                    |
| 共用狀態      | `useState(key, init)`                                                                | 120 處直接 `setShared`，key 是字串，讀取端各自檢查型別 | `defineState(key, { init, parse })`                                      |
| Dev server    | `nuxi dev`                                                                           | 手動 `build` 加 `apply`                                | `vp run dev`                                                             |
| DevTools 元件 | 看得到 props 和狀態，可以編輯，可以跳到原始碼                                        | 只看得到名稱和來源；只能複製 `file#Lx:Cy`              | Props、Styles、Items、Slots、Form、State 面板，加上在編輯器開啟          |
| 編譯期最佳化  | Vue Vapor 不用 VDOM，模板直接編譯成 DOM 操作                                         | 本來就沒有 VDOM，但每個可選 prop 都會產生 closure      | `withProp`、刪除 `themeColor`、靜態樣式降成方法鏈                        |
| 自動匯入      | 元件、composables、utils 都會自動匯入                                                | 明確 import                                            | **不做**，維持明確 import（owner 決定）                                  |

## 4. 目標形態

此節描述理想狀態，第 7 節列出必須保留的合約。

### 4.1 檔案放在哪裡

```text
src/config/themes/                 主題定義（現有）
src/config/ui-settings/            跨元件共用的尺寸和間距，唯一擁有者（現有）
src/ui/app.config.ts               全域元件樣式覆寫（新）
src/ui/runtime/styles.ts           樣式合約、合併、明確的動態套用器（新）
src/ui/runtime/model.ts、form.ts   輸入綁定和表單（新）
src/stores/shared-state.ts         型別化的共用狀態（新；ui 不能 import storage，但可以 import stores）
src/ui/components/button.tsx       元件
src/ui/components/button.styles.ts 元件的樣式表，跟元件放在同一個資料夾
src/ui/regions/header/tab-item.styles.ts 畫面也可以有自己的樣式表
```

不建立全域的樣式資料夾，也不要求每個元件都要有樣式表。

### 4.2 樣式與主題的組織方式（整合 issue #90）

**四層，由下往上覆蓋：**

| 層            | 放在哪裡                                  | 擁有什麼                                                  | 誰來改             |
| ------------- | ----------------------------------------- | --------------------------------------------------------- | ------------------ |
| 1. 主題 token | `src/config/themes/` 和 host 的 `theme()` | 顏色的實際值；切換主題時即時改變                          | 改配色的人         |
| 2. 全域覆寫   | `src/ui/app.config.ts`                    | 某個元件在全站的樣式，例如「所有按鈕的圓角改成 8」        | 想統一調整外觀的人 |
| 3. 元件樣式表 | 元件旁邊的 `*.styles.ts`                  | 元件的 slots、variants、compoundVariants、defaultVariants | 元件作者           |
| 4. 實例覆寫   | 呼叫處的 `ui` prop                        | 單一實例的例外                                            | 使用元件的人       |

另外有兩個既有的擁有者，維持不變：跨元件共用、或被外部讀取的尺寸，放在 `src/config/ui-settings/`，樣式表只能 import，不能複製數值；量測得到的寬度、拖曳位移這類動態值，留在元件裡。

**樣式表長這樣：**

```ts
// src/ui/components/button.styles.ts
import { defineStyles } from "@/ui/runtime/styles";
import {
  ICON_BUTTON__RADIUS_PX,
  ICON_BUTTON__SIZE_PX,
} from "@/config/ui-settings/primitives/icon-button-geometry";

export const styles = defineStyles("button", {
  slots: {
    base: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      radius: ICON_BUTTON__RADIUS_PX,
      cursor: "pointer",
    },
    icon: { size: 14 },
    label: { fontSize: 12 },
  },
  variants: {
    variant: {
      ghost: { base: { color: "muted", hover: { background: "hover", color: "foreground" } } },
      solid: { base: { background: "foreground", color: "background" } },
    },
    size: { sm: { base: { size: ICON_BUTTON__SIZE_PX } }, md: { base: { size: 28 } } },
  },
  compoundVariants: [{ variant: "ghost", size: "sm", ui: { base: { radius: 4 } } }],
  defaultVariants: { variant: "ghost", size: "sm" },
});
```

```tsx
// src/ui/components/button.tsx（元件裡只有結構、ID、無障礙和事件）
import { styles } from "@/ui/components/button.styles";

export function OButton({ id, label, icon, variant, size, ui, onClick }: OButtonProps) {
  const s = resolveStyles(styles, { variant, size }, ui);
  return (
    <Button id={id} accessibility_label={label} style={s.base} on_click={onClick}>
      <svg path={icon} style={s.icon} />
    </Button>
  );
}
```

**樣式合約的規則：**

- 屬性是一份有限的清單，從 pinned 的 host 型別推導，第一版只收實際用到的屬性（`width`、`height`、`padding*`、`gap`、`display`、`alignItems`、`justifyContent`、`radius`、`borderColor`、`background`、`color`、`fontSize`、`opacity`、`overflow`、`cursor`、`hover`……）。寫錯屬性名稱或值是型別錯誤。
- 顏色屬性接受主題 token 字串（`"muted"`）或 hex（`"#ffffff"`）。token 在 render 時用當下的主題解析，不會在 build 或模組初始化時被固定下來。
- 套用順序固定，等於屬性表的順序，沒有 CSS 的 cascade 或 specificity。
- 合併順序固定：元件 `slots` → `app.config` 的 `slots` → variants（`app.config` 的同名 variant 會取代元件的）→ 依宣告順序套用的 compoundVariants → 實例 `ui`。
- variants 只表示視覺狀態。元件現有的優先順序要保留，例如 `IconButton` 的 active 優先於 disabled。
- 樣式表只能 import `@/config/ui-settings/**` 和 `@/ui/runtime/styles`，由 `check:architecture` 的新規則 `styles-purity` 強制。

**在 build 時降級（issue #90 的 build-time lowering）：**

| 原始碼                                                                               | 產生的程式碼                                                                                                                |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `style={styles.slots.base}`                                                          | `.flex().items_center().justify_center().rounded(6).cursor_pointer()`                                                       |
| `style={s.base}`，其中 `s = resolveStyles(styles, { variant: "ghost", size: "sm" })` | 在編譯期選好 variant，直接輸出那一組的方法鏈                                                                                |
| `style={s.base}`，selection 是變數，沒有傳 `ui`                                      | 產生專用的套用函式，內部用 `switch` 分支，每個分支都是直接的方法鏈                                                          |
| `style={s.base}`，有傳 `ui` 覆寫                                                     | `ui === undefined ? <上面的方法鏈> : applyStyle(el, resolveStyles(styles, sel, ui).base, __theme)`，不會呼叫兩次 `.hover()` |
| `style={dynamic(expr)}`                                                              | `applyStyle(el, expr, __theme)`，這是刻意保留的動態路徑                                                                     |
| 其他形式                                                                             | 編譯錯誤 `style-static`，提示改用 `dynamic(…)`，不會默默退回 runtime                                                        |

編譯器只解析樣式表的 AST，不執行任何模組。零風險的保證是一組等價測試：每個 slot、每種 variant 組合，「降級後的方法鏈」和 runtime 的 `applyStyle` 在 recording proxy 上的結果必須完全相同。

**JSX 裡直接用主題：** 沒有樣式表的地方可以寫 `bg={$theme.raised}`。`$theme` 是編譯期巨集，編譯器會在最近的外層函式開頭插入一次 `const __theme = __orcaTheme();`（`theme as __orcaTheme` 匯入自 `herdr`，避免被同名變數遮蔽），再把 `$theme.raised` 換成 `__theme.raised`。不認得的 token、在 `.ts` 檔或模組頂層使用，都是編譯錯誤。合法 token 來自 Herdr 的 `theme()` 文件（`~/.config/herdr-app/herdr.d.ts:370-374`）：`background canvas chrome surface popover raised hover selected border input foreground muted dim accent accent_foreground solid solid_foreground selection working blocked done idle unknown ansi0..ansi15`。

### 4.3 元件 API（對齊 Nuxt UI）

元件一律加 `O` 前綴，就像 Nuxt UI 的 `U` 前綴。原因是 `Button`、`Switch`、`Select` 已經是原生 tag 或 `gpui-base` 的匯出，編譯器會優先把它們當成 builder。

```tsx
import { OButton } from "@/ui/components/button";
import { ODropdownMenu } from "@/ui/components/dropdown-menu";

<OButton id={IDS.close} label={COPY.close} icon="x" color="neutral" variant="ghost" size="sm" onClick={onClose} />

<ODropdownMenu id={IDS.portsMenu} label={COPY.ports} open={open} onUpdateOpen={setOpen} trigger={trigger}
  items={[[{ id: IDS.open, label: COPY.open, icon: "external-link", onSelect: openPort },
           { id: IDS.stop, label: COPY.stop, icon: "square", color: "error", onSelect: stopPort }]]}
  slots={{ itemTrailing: ({ item }) => <div text_size={11}>{item.kbds?.join(" ")}</div> }} />
```

- `IconButton` 和 `DialogButton` 合併成 `OButton`，`onActivate` 改名為 `onClick`。
- `ToggleSwitch` 和 `SettingsToggleSwitch` 合併成 `OSwitch`，綁定方式是 `checked` 加 `onUpdateChecked`。
- 9 個手寫選單和 `Select*` 改用 `ODropdownMenu`、`OSelectMenu` 的 `items`。原本的函式名稱和匯出保留，因為它們是 region 對外的介面，函式本體改成只組出 `items`。
- `items` 的每一項都必須有 `id` 和 `label`，型別會強制。
- 不再需要 `t`：元件的顏色都來自樣式表的 token，或 JSX 裡的 `$theme`。

### 4.4 資料管理（對齊 Nuxt UI 和 Nuxt）

資料流固定成一條方向：

```text
defineState（共用、持久）──讀──▶ <surface>Model ──plain data──▶ view ──props──▶ 元件
        ▲                                                                         │
        └──────────────── 事件處理或命名的 effect 寫入 ◀──── onUpdate*/onSelect ───┘
defineForm / defineModel（單一 View 內的暫時狀態，存在 class 欄位）
```

| 需求                   | API                                                                                            | 取代什麼                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 輸入框（`v-model`）    | `const name = defineModel({ value, onUpdateValue, onSubmit })`，然後 `<OInput model={name} />` | 每個 View 手動 `InputState.new` 並註冊 4 個事件 |
| 表單（`UForm`）        | `defineForm({ state, validate, onSubmit })`，加上 `<OForm>`、`<OFormField name label>`         | 每個對話框自己管理文字、錯誤、忙碌狀態          |
| 共用狀態（`useState`） | `defineState(key, { init, parse })`，提供 `get`、`set`、`update`                               | 120 處直接 `setShared`，讀取端各自檢查型別      |
| 清單（`items`）        | `items` 陣列加 `slots`                                                                         | 呼叫的人自己用迴圈拼出每一列                    |

- `defineModel` 和 `defineForm` 持有 `InputState`，必須跨 render 保留，所以只能在 View 的 `init` 或建構時建立，存在 class 欄位。
- 事件順序跟現在一樣：輸入改變 → `onUpdateValue` → `cx.notify()`。
- 表單在送出前執行 `validate`；某個欄位改變時只清掉那個欄位的錯誤；送出中再按會被忽略；`onSubmit` 丟出例外時，訊息放進 `errors("$form")`，狀態保留，可以再送一次。
- `defineState` 的 `parse` 是信任邊界：`shared.json` 可能壞掉，所以解析失敗就回傳 `init()`，不能當掉。key 字串完全不變。

### 4.5 Runtime 最小化

GPUI 本來就沒有 VDOM，能刪的是編譯器自己產生的開銷：

1. **可選 prop 的 IIFE**：改成共用的 `withProp(el, "px", v)`，不再每次建立 closure，預期 bundle 約少 13 KB。
2. **`themeColor`**：492 個 identity 呼叫全部刪除。
3. **靜態樣式**：降成直接的方法鏈，不需要通用的樣式直譯器（4.2 節）。
4. **ID 前綴串接**：後半段是 runtime 才知道的 domain ID，無法移到編譯期，成本也很低，維持不變。
5. **小型純元件展開**（第 3 階段）：只有在 benchmark 證明有收益時才做。

### 4.6 開發迴圈：`vp run dev`

```text
存檔 → fs.watch(src, recursive) → 150 ms 去抖動 → debug build → 增量 apply → Herdr 熱重載
```

- 目標 home 跟 `vp run apply` 一樣：有設定 `HERDR_APP_HOME` 就用它，否則寫入真正的 Herdr home。
- build 失敗時不 apply。Herdr 遇到壞掉的存檔本來就會保留舊版。
- 第一版直接重用 `build("debug")`，保留全部驗證，所以每輪約 22 秒（debug build 19.1 秒 + apply 2.7 秒）。之後依量測結果決定要不要略過驗證。
- 一次 apply 寫多個檔案時，Herdr 會不會重載多次，還沒量測。第 1 階段 Task 5 會量測，如果會，就改成最後才寫 `main.js`。

### 4.7 DevTools：元件、樣式和資料的透視

| 面板 / 分頁 | 內容                                                                                          | 階段 |
| ----------- | --------------------------------------------------------------------------------------------- | ---- |
| Props       | 每個 prop 的值和來源：`passed`、`default`、`app.config`、`ui`                                 | 2    |
| Styles      | 每個 slot 最後的樣式，每個屬性標出是哪一層設定的：元件、`app.config`、variant、compound、`ui` | 2    |
| Items       | `items` 樹，點一項就跳到它渲染出來的元素                                                      | 2    |
| Slots       | 被覆寫的 slot 和覆寫函式的原始碼位置                                                          | 2    |
| Form        | 表單的 state、每個欄位的錯誤、是否送出中                                                      | 2    |
| State       | 每個 `defineState` key 的目前值，可以直接編輯                                                 | 2    |
| 動作        | 在編輯器開啟元件定義和呼叫處；把 props 複製成 JSX；高亮同一個元件的所有實例                   | 2    |
| Registry    | 掃描 `src/ui/components` 的匯出：名稱、檔案、使用次數、可用的 variants                        | 2    |
| Timeline    | render、task、`herdr.exec` 的時間軸（用現有錄製器的資料）                                     | 3    |
| Render 計數 | 每個 role 每秒 render 幾次                                                                    | 3    |

做法：debug 版的編譯器把 props 交給 `observeComponent(name, sourceId, fn, props)`；`resolveStyles`、`defineForm`、`defineState` 在 debug 版回報資料。production 版完全不帶這些程式碼，由 `verify-profile.ts` 檢查。

### 4.8 激進但零風險的執行規則

每項改進都一次改到位，不讓新舊 API 長期並存。但只有通過以下自動化檢查才能合併：

1. **Render 等價閘門**：新增 `vp run check:render-equivalence --base <ref>`。它在 base 和 head 各跑一次全部 29 個 role 的 render，每個 role 使用從現有測試複製來的 fixture，並固定時間和亂數，然後比對 recording proxy 產生的整棵呼叫樹。差異必須是零，或完全落在任務事先宣告的範圍內。沒有 fixture 的 role 會被列出來。
2. **樣式降級等價**：每個 slot、每種 variant 組合，以及包含 `hover` 的 `ui` 覆寫，降級結果都要等於 `applyStyle` 的結果。
3. **編譯器變更**：每個新行為都要有表格測試，而且 `vp test run src`、`vp run build:debug`、`vp run check:native-jsx` 都要通過。
4. **Bundle 預算**：重構不能讓 `main.js` 變大；預期變小的任務要寫出預期數字。
5. **Production 純淨**：沒有 `$theme`、`observeComponent` 的 props 參數、樣式登錄表或 dev 程式碼；`applyStyle(` 的數量等於原始碼裡 `dynamic(` 的數量，加上有傳 `ui` 參數的 `resolveStyles(` 數量。
6. **每個任務一個 commit**，可以單獨 revert；codemod 完成後，用 grep 確認舊 API 剩下 0 處。
7. **有疑問就停**：出現非預期的差異時，先查原因，不能改測試來讓它通過。

## 5. 與 issue #90 的差異（需要 owner 確認）

這份規格採用 #90 的樣式表做法，但在幾個地方超出 #90 寫下的範圍。這些都是 2026-12-10 owner 要求「資料管理和 UI 樣式參照 Nuxt UI」之後才加入的：

| #90 的寫法                                | 本規格                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| 範例「不是要求改 IconButton 的公開介面」  | `IconButton` 和 `DialogButton` 合併成 `OButton`，`onActivate` 改名為 `onClick` |
| 不做新的 state store；DevTools 不在範圍內 | 新增 `defineState`、`defineModel`、`defineForm`，以及 DevTools 透視            |
| 不能順手改變外觀                          | 遷移時外觀零差異；視覺整併另外列出，每一項都要 owner 核准                      |
| 顏色只透過樣式表裡的語意 token            | 另外保留 JSX 用的 `$theme` 巨集；是否保留，要 owner 決定                       |

## 6. 不做的事

- 不做元件、composables 或 utils 的自動匯入（owner 2026-12-10 決定）。
- 不做 CSS、CSS Modules、選擇器、cascade、Tailwind 或 WebView（issue #90）。
- 不在 runtime 解析靜態樣式，也不做 VDOM。
- 不改 Herdr host，必須能在原版 Herdr.app 上執行。
- 不改用路徑或名稱自動產生 ID，ID 維持明確的常數。
- 不新增測試框架、golden 檔或 snapshot 檔。
- 視覺整併（把幾乎一樣的樣式合併）不會順手做，每一項都要 owner 核准。

## 7. 必須保留的合約

- 保存的資料和 key、host 指令、layout 和 mod 身分、UI ID 都不變。
- 主題 token 在 render 時讀取，支援即時切換主題。
- 事件順序、propagation、鍵盤操作、取消和清理行為不變。
- 每個設定只有一個擁有者：共用尺寸在 `ui-settings`，顏色在主題，元件專屬的視覺數值在它的樣式表。
- 元件名稱不能跟原生 tag 或 `gpui-base`、`gpui-kit` 的匯出重複。
- production bundle 不能包含 debug 或 dev 程式碼。

## 8. 階段

| 階段 | 範圍                                                                                                                                                                                                                                                                           | 計畫                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| 1    | Render 等價閘門；`withProp`；`$theme` 巨集；刪除 `themeColor`；`vp run dev`                                                                                                                                                                                                    | `docs/superpowers/plans/2026-12-09-nuxt-dx-phase-1.md` |
| 2    | 盤點；`defineStyles` 樣式合約和 `app.config`；靜態樣式在 build 時降級；`OButton`、`OSwitch`、header 樣式分離（issue #90 的三個試點）；`ODropdownMenu`、`OSelectMenu`；`defineModel` 和 `OInput`；`defineForm` 和 `OForm`；`defineState`；移除 `t`；DevTools 透視；視覺整併提案 | `docs/superpowers/plans/2026-12-09-nuxt-dx-phase-2.md` |
| 3    | 其餘元件、region、page、overlay 全面改用樣式表；DevTools 的 Timeline 和 Render 計數，以及 `watchFolder` 橋接；roles 由資料夾產生；`mountRole` 測試工具；產生器；小型純元件展開（需量測）                                                                                       | 之後另寫計畫                                           |

## 9. 實驗紀錄

- 編譯 `src/ui/components/icon-button.tsx`：一個 `<Button>` 產生 11 層巢狀 IIFE。實驗腳本只放在 scratchpad，沒有進入 repo。
- `vp run build`：7.68 秒和 10.12 秒（兩次）；`vp run build:debug`：19.14 秒。
- 對隔離 home 執行 `vp run apply`：第一次 1.93 秒（`copied: 211`），重跑 1.30 秒（`copied: 0`）；`vp run apply:debug`：2.71 秒（`copied: 3, deleted: 1`）。
- bundle 分析：568 個 IIFE，共 19,661 bytes；2,585 個 `.when(`。
- 沒有量測：存檔到畫面更新的實際延遲、host 多久呼叫一次 `render`。

## 10. 參考

- [Nuxt UI 元件主題](https://ui.nuxt.com/docs/getting-started/theme/components)
- [Nuxt UI DropdownMenu](https://ui.nuxt.com/docs/components/dropdown-menu)
- [Nuxt DevTools 功能](https://devtools.nuxt.com/guide/features)
- [Vue DevTools 功能](https://devtools.vuejs.org/getting-started/features)
- [Vue DevTools open in editor](https://devtools.vuejs.org/guide/open-in-editor.html)
- [Vite DevTools](https://devtools.vite.dev/guide/)
- [Vue Vapor mode 概覽](https://vueschool.io/articles/news/building-vues-high-performance-future-vapor-mode-insights-from-rizumu-ayakas-vue-js-nation-2025-talk/)
- Issue #90：Implement Type-safe Native StyleSheets with Build-time GPUI Lowering
