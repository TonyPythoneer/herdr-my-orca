# Nuxt 等級開發體驗：設計規格

日期：2026-12-09
狀態：草案，等待 owner 審閱
實作計畫（第 1 階段）：`docs/superpowers/plans/2026-12-09-nuxt-dx-phase-1.md`

## 1. 一句話

把 Orca 的 UI 開發改成像 Nuxt 加 Nuxt UI 一樣：元件不用 import 就能寫成 `<OButton variant="ghost" size="sm">`，資料用 `items` 陣列傳入，主題寫成 `bg={$theme.muted}`，存檔後 Herdr 自動重新載入，DevTools 能點一下就打開原始碼。能在編譯期完成的工作都移到編譯器，runtime 只留 host 必須在執行期做的事。

## 2. 現況證據（2026-12-09 量測，程式碼以 `develop` @ `61785d2f` 為主，部分 build 數字在相近的 `fix/simply-v2` 上量測）

| 項目                                                      | 數字                                                                  | 來源                                                      |
| --------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------- |
| `src/ui` 的 `.tsx` 檔                                     | 99 個，共 40,979 行                                                   | `find src/ui -name '*.tsx'`                               |
| 其中 import 敘述佔的行數                                  | 3,928 行（約 9.6%）                                                   | 實驗腳本計算                                              |
| `ui-settings` 常數                                        | 1,138 個，分在 55 個檔案                                              | `src/config/ui-settings`                                  |
| `ui-ids` 常數                                             | 548 個，分在 39 個檔案                                                | `src/config/definitions/ui-ids`                           |
| `themeColor(...)` 呼叫                                    | 492 次，但 runtime 只是 identity cast                                 | `src/ui/runtime/theme-color.ts:3-5`                       |
| 手動傳 `t={t}` 主題                                       | 47 處；`t:` 主題型別參數約 556 處                                     | grep                                                      |
| 直接 import `herdr` 的 UI 檔                              | 91 個；有 `<surface>Model` 的只有 3 個                                | scout                                                     |
| production bundle                                         | `dist/mods/orca/main.js` 908,631 bytes，一個檔                        | `vp run build`                                            |
| 可選 prop 的 IIFE 包裝 `((e,t)=>t===void 0?e:e.px(t))(…)` | 568 個，共 19,661 bytes；每次 render 都建立一個 closure               | bundle regex                                              |
| `.when(` 呼叫                                             | 2,585 個                                                              | bundle grep                                               |
| `vp run build`（production）                              | 7.7–10.1 秒（打包本身 0.8–2.1 秒，其餘是驗證和 `herdr-app check`）    | `/usr/bin/time`                                           |
| `vp run apply`（隔離的 `HERDR_APP_HOME`）                 | 第一次 1.9 秒複製 211 檔；沒變更時 1.3 秒複製 0 檔                    | `/usr/bin/time`                                           |
| Herdr mod 熱重載                                          | 「Saving any file reloads every copy in place」；壞掉的存檔會保留舊版 | `~/.config/herdr-app/AGENTS.md:85, 1145`                  |
| watch / dev server                                        | 沒有。唯一的 watcher 是 DevTools 橋接，每 300 ms 節流                 | `src/vite-plus/inject/devtools/devtools-bridge.ts:10,157` |
| DevTools 開啟方式                                         | debug build 才有；另開第二個 Herdr instance，用 JSON 檔交換資料       | `devtools-window.ts:69-84`                                |

編譯器現況（這是好消息）：JSX 已經在編譯期變成 builder 鏈，例如 `<v_flex gap={8} px={2} />` 變成 `v_flex().gap(8).px(2)`（`src/test/vite-plus/native-jsx/compile.test.ts:37-52`）。production 沒有 runtime props 解析器，`applyNativeProps` 只在 debug 用（`src/vite-plus/compiler/native-jsx/runtime.ts`）。所以我們不用重寫編譯器，而是補上 Nuxt 有、我們沒有的那幾層。

## 3. Nuxt 對照表

| Nuxt 功能                    | Nuxt 做法                                                                      | Orca 現況                                                                                          | 目標                                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 元件自動匯入                 | 掃描 `app/components/`，產生 `.nuxt/components.d.ts`，build 時只帶入用到的元件 | 大寫 tag 會變成函式呼叫，但每個元件都要手動 import（`compile.ts:428-429, 612-624`）                | 編譯器掃描 `src/ui/components/**`，碰到沒綁定的大寫 tag 就自動注入 import；產生全域型別                                                  |
| 目錄前綴                     | `components/base/Foo/Button.vue` 會變成 `<BaseFooButton>`                      | 沒有                                                                                               | 子資料夾名稱變成前綴，例如 `components/switch/toggle-switch.tsx` 匯出 `ToggleSwitch` 仍叫 `ToggleSwitch`（名稱以匯出名為準，不以路徑拼） |
| 明確匯入的退路               | `import { X } from '#components'`                                              | 只有明確 import                                                                                    | 明確 import 仍可用，自動匯入不會覆蓋同名的區域綁定                                                                                       |
| Composables / utils 自動匯入 | `app/composables`、`app/utils` 由 unimport 掃描，產生 `.nuxt/imports.d.ts`     | 91 個檔直接呼叫 `herdr` 的 `theme()`、`shared()`                                                   | `useTheme()`、`useShared(key)`、`useSettings()`、`useProps()` 自動匯入，只能在 `<surface>Model` 裡用                                     |
| 編譯期巨集                   | `definePageMeta`、`defineProps` 在 build 時被抽出、不進 runtime                | R2/R3/R4 診斷規則；`spread` 是唯一會讓 build 失敗的規則                                            | 新增 `$theme.<token>` 巨集（第 1 階段）和 hover 物件巨集（第 3 階段），在編譯期驗證                                                      |
| 型別產生                     | `nuxi prepare` 產生 `.nuxt/`                                                   | `vp run check:herdr-types` 產生 `native-jsx.d.ts`                                                  | `vp run prepare` 產生 `src/types/generated/components.d.ts`；`dev` 自動執行；測試檢查產生的檔案沒有過期                                  |
| Dev server + HMR             | `nuxi dev`，存檔後立即看到，保留狀態                                           | 手動 `build` 加 `apply`，沒有 watch                                                                | `vp run dev`：監看 `src`，debug build，增量 apply，Herdr 自己熱重載                                                                      |
| 以檔案為基礎的註冊           | `pages/` 自動變成路由                                                          | 新增畫面要改 `mod-ids.ts` 和 `native-orca.ts` 的 roles 表（`native-orca.ts:68-98`）                | 第 3 階段：roles 表由資料夾產生                                                                                                          |
| app.config                   | 單一型別化物件                                                                 | 1,138 個獨立常數，一個畫面要 import 55 個                                                          | 第 3 階段：每個畫面一個 `ui` 物件，打包時內嵌成數字                                                                                      |
| Vapor 模式                   | 不用 VDOM，模板直接編譯成 DOM 操作，runtime 更小                               | 本來就沒有 VDOM，GPUI 每次 render 重建元素                                                         | 刪掉每次 render 都會建立的 closure 和 identity 函式；小型純元件可選擇在呼叫處展開                                                        |
| DevTools：Components 分頁    | 列出所有元件、來源，可跳到原始碼                                               | 有元件樹、Builders、Pick、事件、Console、prop 覆寫、logpoint                                       | 加上元件登錄表分頁（名稱、檔案、使用次數）                                                                                               |
| DevTools：Open in editor     | 點元件名稱就用編輯器打開                                                       | 只有「複製 `file#Lx:Cy`」（`devtools-ids.ts:10`）                                                  | 直接用 `code -g file:line:col` 打開                                                                                                      |
| DevTools：State / Timeline   | 狀態編輯器；Timeline 記錄 composable 呼叫和路由變化                            | 錄製器已經在收集 render、task、exec 事件，但沒有時間軸 UI                                          | State 分頁（View 欄位、`shared` key、settings）；Timeline 分頁用現有錄製器資料                                                           |
| 測試工具                     | `@nuxt/test-utils` 的 `mountSuspended`                                         | 錄製用 proxy（`src/test/stubs/gpui-recording.ts:21-56`），每個測試自己設定假的 `__herdr*` 全域變數 | 第 3 階段：`mountRole(Role, { props, theme, shared })`                                                                                   |

## 4. 如果從零開始：目標形態

此節先忽略 repo 結構限制，只描述理想狀態。第 6 節再列出必須保留的合約。

### 4.1 目錄就是設定

```text
src/ui/
  components/      自動匯入的 tag：<IconButton>、<DialogButton>、<ToggleSwitch>
  composables/     自動匯入：useTheme、useShared、useSettings、useProps、useKeys
  regions/<name>/  畫面；資料夾名稱就是 role（第 3 階段）
  overlays/<name>/
  pages/<name>/
src/types/generated/ 產生的檔案，進 Git，並有測試檢查是否過期（沿用 native-jsx.d.ts 的做法）：components.d.ts、theme.d.ts
```

### 4.2 元件寫法：之前 vs 之後

之前（`src/ui/regions/bottom-ports/native-bottom-ports.tsx`）：

```tsx
import { activeIconButtonStyle, IconButton } from "@/ui/components/icon-button";
import { themeColor } from "@/ui/runtime/theme-color";
// ……另外 55 個常數 import

function portTheme(): PortTheme {
  const raw = theme();
  return { surface: themeColor(raw.surface), border: themeColor(raw.border) /* …共 10 個 */ };
}

<IconButton
  id={BOTTOM_PORTS__CLOSE_BUTTON_ID}
  label={COPY.close}
  icon="×"
  t={t}
  border={t.border}
  bg={t.raised}
  color={t.foreground}
  onActivate={onClose}
/>;
```

之後：

```tsx
<IconButton
  id={BOTTOM_PORTS__CLOSE_BUTTON_ID}
  label={COPY.close}
  icon="×"
  border={$theme.border}
  bg={$theme.raised}
  color={$theme.foreground}
  onActivate={onClose}
/>
```

- 不用 import `IconButton`：編譯器從登錄表注入。
- 不用 `portTheme()`、不用 `themeColor`、不用傳 `t`。
- `$theme` 是編譯期巨集，不是 runtime 物件。編譯器把 `$theme.raised` 換成 `__theme.raised`，並在最近的外層函式開頭插入一次 `const __theme = theme();`。如果外層是只有運算式的箭頭函式，就先改成區塊。主題可以即時切換，所以 token 必須在 render 時讀取，絕不能在編譯期換成固定的 hex。
- 同一個巨集同時適用原生 tag（`<div bg={$theme.raised}>`）和元件 props，編譯器不需要知道型別。
- 不認得的 token（例如 `$theme.raisd`）在編譯期報錯（新診斷規則 `theme-token`，會讓 build 失敗）。`$theme` 只能以 `$theme.<token>` 形式使用，單獨的 `$theme` 也會報錯。
- 合法 token 清單來自 Herdr 為 `theme()` 寫的文件（`~/.config/herdr-app/herdr.d.ts:370-374`）：`background canvas chrome surface popover raised hover selected border input foreground muted dim accent accent_foreground solid solid_foreground selection working blocked done idle unknown ansi0..ansi15`。pinned 的 `host.d.ts:22576` 只把 `theme()` 宣告成 `Record<string, string>`，所以這份清單固定在 `src/vite-plus/compiler/native-jsx/theme-tokens.ts`。
- 為什麼不用 `bg="raised"` 這種字串寫法：元件 props 會先經過元件內部再傳給原生 tag，編譯器在呼叫處不知道哪個 prop 是顏色。`$theme.x` 不管出現在哪裡都很明確。

元件本身也會變短。`src/ui/components/icon-button.tsx` 現在有 280 行，其中 `optionalValue`、`definedOptions`、`resolveIconButtonOptions` 這些函式只是在處理 `null` 和 `undefined`。但編譯器本來就會略過值為 `undefined` 的 prop，所以這些函式可以刪掉，元件直接用解構預設值。

### 4.3 Hover 物件（第 3 階段）

```tsx
<Button hover={{ bg: $theme.hover, text_color: $theme.foreground }} />
```

編譯成 `.hover((s) => s.bg(__theme.hover).text_color(__theme.foreground))`。這取代了每個元件裡手寫的 `buttonHoverStyle` 函式。

### 4.4 Runtime 最小化

GPUI 本來就沒有 VDOM，每次 render 都直接建立元素，所以 Vue Vapor 那種「拿掉 VDOM」的收益，我們本來就有了。我們能刪的是編譯器自己產生的開銷：

1. **可選 prop 的 IIFE。** 現在每個動態 prop 會產生 `((el, value) => (value === undefined ? el : el.px(value)))(el, v)`，共 568 處、19.6 KB，而且每次 render 都會建立 closure。改成呼叫一個共用 helper `withProp(el, "px", v)`。這不會建立 closure，原始碼大小也固定。如果值是字面量或 `ui-settings` 常數，直接輸出 `.px(v)`。
2. **`themeColor`。** 492 個 identity 呼叫，全部刪除，只保留型別。
3. **ID 前綴串接。** 210 處在 runtime 拼字串（`` `${PREFIX}${id}` ``）。後半段是 runtime 才知道的 domain ID，所以這個串接無法移到編譯期，而且成本很低，不需要改。這裡記錄下來，以免之後有人誤以為能省下成本。
4. **小型純元件展開（第 3 階段，需量測）。** 元件如果沒有 host 讀取、沒有狀態，就可以在呼叫處展開，省掉 props 物件和函式呼叫。只有在 `benchmark-host-calls` 證明有收益時才做。

### 4.5 開發迴圈：`vp run dev`

```text
存檔 → fs.watch(src, recursive) → 150 ms 去抖動 → debug build → 增量 apply → Herdr 熱重載
```

- 目標 home 跟 `vp run apply` 一樣：有設定 `HERDR_APP_HOME` 就用它，否則寫入真正的 Herdr home。dev 寫入的是完整的 debug build，不是探針。
- apply 已經是增量的（沒變更時複製 0 個檔）。但一次 apply 寫入多個檔案時，Herdr 是否會重載多次還沒有量測。第 1 階段 Task 6 會量測；如果會多次重載，就把 apply 改成最後才寫 `main.js`。
- build 失敗時不 apply。Herdr 遇到壞掉的存檔本來就會保留舊版。
- 狀態保留（類似 HMR）：只在 debug 版，View 在 `close` 時把互動狀態存進 `shared("orca.dev.hmr")`，`init` 時再讀回來。production 不帶這段程式。
- 第一版直接重用 `build("debug")` 再做 debug apply，保留全部驗證（包括 QuickJS 檢查）。所以每次迴圈約 22 秒：實測 debug build 19.1 秒，apply 2.7 秒。這比 Nuxt 慢很多，但沒有風險。第 3 階段再依量測結果，決定要不要略過驗證或改成只重新打包。存檔到畫面更新的延遲還沒有實測，第 1 階段的驗收步驟要補上。

### 4.6 DevTools 補齊（open-in-editor 和 Registry 在第 2 階段，其他在第 3 階段）

| 分頁               | 內容                                                              | 資料來源                                         |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------------ |
| Components（現有） | 加上「在編輯器開啟」按鈕                                          | `sources` 已有 `file#Lx:Cy`                      |
| Registry（新）     | 自動匯入的元件：名稱、檔案、使用次數                              | 元件登錄表（`component-registry.ts`）            |
| State（新）        | 選取元素所屬的 View 欄位、`shared` key、settings；`shared` 可編輯 | debug runtime                                    |
| Timeline（新）     | render、task、`herdr.exec` 的時間軸，可依 role 過濾               | 現有錄製器（`inject/observability/recorder.ts`） |
| Render 計數（新）  | 每個 role 每秒 render 幾次，可以抓出重複 render                   | 錄製器                                           |

橋接機制：把每 300 ms 的節流換成 Herdr 的 `watchFolder`，有變化才觸發。保留第二個 instance 的設計，因為它不會影響被檢查的 app。

### 4.7 產生器

`vp run add component <name>` 和 `vp run add region <name>`：建立元件檔、測試檔，以及 `ui-ids` 項目。

### 4.8 元件 API：對齊 Nuxt UI

現況的問題（使用者說的「hardcore」）：

- `IconButton` 有 18 個平鋪選項（`t, active, disabled, color, hover, hoverBg, hoverFg, size, w, h, px, radius, border, bg, textSize, tooltip, flex_none, onActivate`），另外還有 `id, label, icon, children`（`src/ui/components/icon-button.tsx:29-53`）。顏色和尺寸都由呼叫的人自己組合，所以同一種「幽靈按鈕」在不同檔案裡有不同的拼法。
- `SelectionListItem` 要求呼叫的人傳 `t`、`horizontalMargin`、`itemHeightPx`、`px`、`pl`、`pr`、`gap`、`wFull`、`justifyStart`（`src/ui/components/select.tsx:25-47`）。
- 選單和清單要由呼叫的人自己用迴圈拼出每一列，沒有 `items` 資料模型。`src/ui/regions` 裡有 9 個各自手刻的 `*DropdownMenu` 函式，例如 `PortsDropdownMenu`（`native-bottom-ports.tsx:494`）和 `KeepComputerAwakeDropdownMenu`（`native-bottom-keep-awake.tsx:150`）。
- 每個元件都要傳主題 `t`。

Nuxt UI 的做法（[主題文件](https://ui.nuxt.com/docs/getting-started/theme/components)、[DropdownMenu](https://ui.nuxt.com/docs/components/dropdown-menu)）：

| 概念         | Nuxt UI                                                                                      | Orca 目標                                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 語意化 props | `color="primary" variant="ghost" size="sm"`                                                  | 相同：用 `color`、`variant`、`size` 取代平鋪的 `bg/hoverBg/hoverFg/textSize/radius`                                       |
| 元件主題     | 每個元件都有 `slots`、`variants`、`compoundVariants`、`defaultVariants`（Tailwind Variants） | `defineVariants({ slots, variants, compoundVariants, defaultVariants })`，slot 的值是 builder props 物件，不是 class 字串 |
| 全域覆寫     | `app.config.ts` 裡的 `ui.button`                                                             | `src/ui/app.config.ts` 裡的 `ui.button`，改一處全站一致                                                                   |
| 單一實例覆寫 | `ui` prop，優先權最高                                                                        | `ui={{ icon: { size: 14 } }}`，以 slot 為單位做淺層合併                                                                   |
| 資料注入     | `items` 陣列，欄位有 `label`、`icon`、`kbds`、`disabled`、`onSelect`；分組用 `Item[][]`      | 相同：`<ODropdownMenu items={[[{ label, icon, kbds, onSelect }]]} />`                                                      |
| Slots        | `#item-leading`、`#item-trailing`，也能依 `item.slot` 命名                                   | 用 render prop：`slots={{ itemLeading: (ctx) => <…/> }}`，`ctx` 含 `item`、`index`、`active`                              |
| v-model      | `v-model` 等於 `modelValue` 加 `update:modelValue`                                           | `value` 加 `onUpdateValue`；`ToggleSwitch` 用 `checked` 加 `onUpdateChecked`                                              |

之後的寫法：

```tsx
<OButton id={IDS.close} label={COPY.close} icon="x" color="neutral" variant="ghost" size="sm" onClick={onClose} />

<ODropdownMenu id={IDS.portsMenu} label={COPY.ports}
  items={[[{ id: IDS.open, label: COPY.open, icon: "external-link", onSelect: openPort },
           { id: IDS.stop, label: COPY.stop, icon: "square", color: "error", onSelect: stopPort }]]} />
```

控制 runtime 成本的方式：

- `defineVariants` 在模組初始化時只建立設定。`resolveVariants(config, props)` 以 `${variant}|${size}|${color}|…` 為 key 做記憶化，每種組合只算一次，之後都是 O(1) 查表。
- `ui` 覆寫只在有傳 `ui` 時才合併，而且只是 slot 層級的淺層合併。
- 元件內部把 slot 的每個 prop 明確寫到原生 tag 上（`h={base.h} px={base.px} bg={base.bg}`）。值為 `undefined` 的 prop 由 `withProp` 略過。原生 tag 仍然不能用 spread，所以編譯器規則不變。
- 第 3 階段評估：呼叫處的 `variant`、`size`、`color` 全是字面量時，直接在編譯期查表並把結果內嵌進去。前提是 benchmark 證明有收益。
- 元件改成在內部讀 `$theme`，所以不再需要 `t`。這會改變現有的「元件不讀 host」規則。`$theme` 是編譯期巨集，展開後的 `theme()` 在 render 期間呼叫，所以元件仍是純函式：主題和 props 相同，結果就相同。
- 每個互動項目仍然有明確且穩定的 `id` 和 `label`。`items` 裡的每一項都必須帶 `id`，型別會強制。

### 4.9 DevTools 的元件透視（對齊 Vue / Nuxt DevTools）

現況：JSX 元素有 props 預覽和 `changedProps`（`src/vite-plus/inject/observability/component-tree.ts:496-504`）。但元件只記錄名稱和來源，`debug.ts:560-566` 的 `observeComponent` 沒有收到 props，所以 DevTools 看不到 `<IconButton>` 收到了什麼資料。

目標（[Vue DevTools 的 Components 分頁](https://devtools.vuejs.org/getting-started/features)能查看和編輯狀態；Nuxt DevTools 能跳到原始碼）：

| 面板     | 內容                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| Props    | 每個 prop 的值，以及值的來源：`passed`（呼叫處）、`default`（元件預設）、`app.config`（全域覆寫）、`ui`（實例覆寫） |
| Variants | 解析後的 `variant/size/color` key、命中的 `compoundVariants`、每個 slot 最後的 builder props                        |
| Items    | `items` 陣列的樹狀預覽；點選一項就跳到它渲染出來的元素                                                              |
| Slots    | 被覆寫的 slot，以及覆寫函式的原始碼位置                                                                             |
| 編輯     | 直接改 prop 或 variant，立即重新渲染（沿用現有的 prop override 機制）                                               |
| 動作     | 用編輯器開啟元件定義和呼叫處；把目前的 props 複製成 JSX；高亮同一個元件的所有實例                                   |
| Registry | 每個元件的名稱、檔案、使用次數，以及可用的 variants                                                                 |

做法：debug 版的編譯器在呼叫元件時，把 props 物件和呼叫處位置一起交給 `observeComponent(name, sourceId, fn, props)`。debug 版的 `resolveVariants` 會回報解析結果。production 版完全不帶這些程式碼，由 `verify-profile.ts` 檢查。

### 4.10 激進但零風險的執行規則

每項改進都一次改到位，不讓新舊 API 長期並存。但只有通過以下自動化檢查才能合併：

1. **Render 等價閘門。** 新增 `vp run check:render-equivalence --base <ref>`。它在 base 和 head 各執行一次全部 29 個 role 的 render，用測試的 recording proxy（`src/test/stubs/gpui-recording.ts`）把整棵 builder 呼叫樹序列化成 JSON，再在記憶體中比對。差異必須是零，或完全落在該任務事先宣告的預期差異內。不寫 golden 檔，兩邊都是當場算出來的。
2. **編譯器變更**：每個新行為都要在 `compile.test.ts` 加一列表格測試，而且 `vp test run src`、`vp run build:debug`、`vp run check:native-jsx` 都要通過。
3. **Bundle 預算**：記錄 `main.js` 的 bytes。重構不能讓它變大；預期會變小的任務要寫出預期數字。
4. **Production 純淨**：`verify-profile.ts` 確認 production 版沒有 `$theme`、`observeComponent`，也沒有 dev 程式碼。
5. **每個任務一個 commit**，可以單獨 revert。codemod 完成後，用 grep 確認舊 API 剩下 0 處。
6. **有疑問就停**：等價閘門出現非預期的差異時，先查清楚原因，不能改測試來讓它通過。

## 5. 不做的事

- 不在 runtime 解析 props，也不做 VDOM：編譯期已經完成這些工作。
- 不改 Herdr host，必須能在原版 Herdr.app 上執行。
- 不改用路徑或名稱自動產生 ID：改名會打壞 `keys.json` 綁定和保存的狀態。ID 維持明確的常數。
- 不新增測試框架。

## 6. 必須保留的合約

- 保存的資料和 key、host 指令、layout 和 mod 身分、UI ID 都不變。
- 主題 token 在 render 時讀取（支援即時切換主題）。
- 事件順序、propagation、鍵盤操作、取消和清理行為不變。
- 自動匯入不能覆蓋檔案內同名的綁定（區域變數優先，跟 Nuxt 的明確 import 一樣）。
- 自動匯入只處理 JSX tag。在 JSX 以外參照登錄表元件卻沒有 import 時，編譯期就要報錯（`component-reference`），因為全域型別會讓它通過 `vp check`。
- 元件名稱不能跟原生 tag 或 `gpui-base`、`gpui-kit` 的匯出重複（例如 `Button`、`Switch`、`Select`），所以 Nuxt UI 風格的元件一律加 `O` 前綴，就像 Nuxt UI 的 `U`。
- `$theme` 只能在 `.tsx` 檔的函式裡使用，`.ts` 檔或模組頂層使用都是編譯錯誤。產生的程式碼用 `theme as __orcaTheme` 匯入，避免被同名的區域變數遮蔽。
- 名稱衝突（兩個元件匯出同一個名字）要在 `prepare` 時讓 build 失敗，不能默默選一個。
- production bundle 不能包含 debug 或 dev 程式碼（`verify-profile.ts` 已有檢查）。

## 7. 階段

| 階段 | 範圍                                                                                                                                                                                                                                                                          | 計畫                                                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 1    | Render 等價閘門；`vp run dev`；元件自動匯入和產生型別；`$theme` 巨集；刪除 `themeColor`；`withProp` 取代 IIFE                                                                                                                                                                 | `docs/superpowers/plans/2026-12-09-nuxt-dx-phase-1.md` |
| 2    | Nuxt UI 風格的元件 API（`defineVariants`、`app.config`、`ui` prop、`items`、slots、`value`/`onUpdateValue`），改寫成 `OButton`、`OSwitch`、`OSelectMenu`，新增 `ODropdownMenu`；DevTools 元件透視（Props、Variants、Items、Slots、Registry、open-in-editor） | `docs/superpowers/plans/2026-12-09-nuxt-dx-phase-2.md` |
| 3    | DevTools 的 State、Timeline、Render 計數，以及 `watchFolder` 橋接；hover 物件巨集；composables 自動匯入並強制 `Model` 模式；roles 由資料夾產生；`ui` 設定物件；`mountRole` 測試工具；產生器；呼叫處的 variant 編譯期內嵌和純元件展開（兩者都需量測）                          | 之後另寫計畫                                           |

## 8. 實驗紀錄

- 編譯 `src/ui/components/icon-button.tsx`：一個 `<Button>` 產生 11 層巢狀 IIFE。實驗腳本只放在 scratchpad，沒有進入 repo。
- `vp run build`：7.68 秒和 10.12 秒（兩次）；`vp run build:debug`：19.14 秒。
- 對隔離 home 執行 `vp run apply:debug`：2.71 秒（`copied: 3, deleted: 1`）。
- 對隔離 home 執行 `vp run apply`：第一次 1.93 秒（`copied: 211`），重跑 1.30 秒（`copied: 0`）。
- bundle 分析：568 個 IIFE，19,661 bytes；2,585 個 `.when(`。
- 沒有量測：存檔到畫面更新的實際延遲（需要另開一個隔離的 Herdr instance）、host 多久呼叫一次 `render`。

## 9. 參考

- [Nuxt components 目錄](https://nuxt.com/docs/directory-structure/app/components)
- [Nuxt auto-imports](https://nuxt.com/docs/4.x/guide/concepts/auto-imports)
- [Nuxt lazy hydration](https://nuxt.com/docs/4.x/api/utils/define-lazy-hydration-component)
- [Nuxt DevTools 功能](https://devtools.nuxt.com/guide/features)
- [Vite DevTools](https://devtools.vite.dev/guide/)
- [Vue DevTools open in editor](https://devtools.vuejs.org/guide/open-in-editor.html)
- [Vue Vapor mode 概覽](https://vueschool.io/articles/news/building-vues-high-performance-future-vapor-mode-insights-from-rizumu-ayakas-vue-js-nation-2025-talk/)
- [Nuxt UI 元件主題](https://ui.nuxt.com/docs/getting-started/theme/components)
- [Nuxt UI DropdownMenu](https://ui.nuxt.com/docs/components/dropdown-menu)
- [Vue DevTools 功能](https://devtools.vuejs.org/getting-started/features)
- [GPUI `derive(IntoElement)`](https://docs.rs/gpui/0.2.2/gpui/derive.IntoElement.html)
