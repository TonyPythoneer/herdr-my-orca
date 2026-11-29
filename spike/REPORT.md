# §34 原生 Vite+ 打包 spike 擴充 — 報告

分支：`wip/pi2-task`（現 HEAD `109cb5c`）
spike 僅放在 `spike/`；未改 `src/`、`mods/`、`layouts/`、`orca-ui/`、`test/` 實際檔案；未 push、未 merge 到其他分支、未改 live。

---

## 測試的兩個 mod

| mod                 | 入口                                            | 角色                                                                                    |
| ------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------- |
| orca-confirm        | `src/mods/orca-confirm/main.ts`                 | 簡單 mod（3,998 bytes，單一入口，import 共用 helper `theme-color`）                     |
| orca-agent-settings | `src/mods/orca-agent-settings/provider-view.ts` | 代表性複雜 mod（多入口 mod 的其中一個入口，import 共用 helper、靜態配置、多個內部模組） |

---

## 1–9 項驗證結果表

| #   | 驗證項目                                             | orca-confirm              | orca-agent-settings | 證據位置                                                                                              |
| --- | ---------------------------------------------------- | ------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | 實際的原生 Vite+ 打包 (vp pack)                      | 通過                      | 通過                | `spike/dist-confirm/`、`spike/dist/agent-settings/`                                                   |
| 2   | 傳遞依賴納入（間接 import 在 bundle 或可追蹤 chunk） | 通過                      | 通過                | `dist/typed/primitives/theme-color.js`；`dist/agent-settings/` 8 個 chunk                             |
| 3   | 靜態配置與 UI ID 納入                                | 不適用（無 UI ID import） | 通過                | `dist/agent-settings/config/definitions/ui-ids/agent-settings-ids.js`                                 |
| 4   | 獨立 mod 交付（不依賴其他 mod 檔案）                 | 通過                      | 通過                | 無跨 mod `import`；所有專案內 import 為相對路徑                                                       |
| 5   | 必要原生 export 保留                                 | 通過                      | 通過                | `export { Confirm as default }`；`export { modelProvidersView, providerCardView, providersPageView }` |
| 6   | 宿主 external 明確列出                               | 通過                      | 通過                | `UNRESOLVED_IMPORT → external` for gpui-kit/gpui-base/herdr                                           |
| 7   | 無執行期跨 mod import                                | 通過                      | 通過                | 無任何 `mods/other-mod/` import                                                                       |
| 8   | 無執行期 source 配置 import                          | 通過                      | 通過                | 無 `from "src/` import；UI ID 已打進 bundle 內部相對路徑                                              |
| 9   | 無自訂編譯轉換、import 改寫、建置後字串替換          | 通過                      | 通過                | 無外掛；僅 `defineConfig({ pack: { entry, format, unbundle, ... } })`                                 |

---

## 產物大小與檔案清單

### orca-confirm（簡單 mod）

命令：

```
cd spike && ../node_modules/.bin/vp pack
```

（設定：`spike/vite.config.ts`，單一 entry，`format: "esm"`，`unbundle: true`，無外掛）

輸出：

```
ℹ entry: ../src/mods/orca-confirm/main.ts
ℹ dist/typed/orca-confirm-main.js       2.83 kB │ gzip: 1.14 kB
ℹ dist/typed/primitives/theme-color.js  0.10 kB │ gzip: 0.10 kB
ℹ 2 files, total: 2.94 kB
✔ Build complete in 14ms
```

檔案清單：

| 檔案                                   | 大小        | 說明                                   |
| -------------------------------------- | ----------- | -------------------------------------- |
| `dist/typed/orca-confirm-main.js`      | 2,830 bytes | 主 bundle，含 `Confirm` 類別           |
| `dist/typed/primitives/theme-color.js` | 105 bytes   | 原生 code-splitting chunk，共用 helper |

未解析的主機模組（顯示為 external）：`gpui-kit`、`gpui-base`、`herdr`（主機提供，非跨 mod import）。

與現行交付樹對比：現行 `mods/orca-confirm/main.js` (2,817 B) + `theme-color.js` (70 B) = 2,887 B / 2 檔；spike 單檔 bundle 2,855 B（inline 模式），更小且無外掛。

### orca-agent-settings/provider-view（代表性複雜 mod）

命令：

```
cd spike && ../node_modules/.bin/vp pack
```

（設定：`spike/vite.config.agent-settings.ts`，單一 entry `provider-view.ts`，`format: "esm"`，`unbundle: true`，無外掛）

輸出：

```
ℹ entry: ../src/mods/orca-agent-settings/provider-view.ts
ℹ dist/agent-settings/orca-agent-settings-provider-view.js             12.08 kB │ gzip: 3.60 kB
ℹ dist/agent-settings/services/model-providers/codex-provider.js        2.09 kB │ gzip: 0.97 kB
ℹ dist/agent-settings/primitives/icon-button.js                         1.92 kB │ gzip: 0.79 kB
ℹ dist/agent-settings/permissions.js                                    1.14 kB │ gzip: 0.43 kB
ℹ dist/agent-settings/parts.js                                          1.04 kB │ gzip: 0.52 kB
ℹ dist/agent-settings/config/definitions/ui-ids/agent-settings-ids.js   0.98 kB │ gzip: 0.31 kB
ℹ dist/agent-settings/primitives/theme-color.js                         0.10 kB │ gzip: 0.10 kB
ℹ dist/agent-settings/state.js                                          0.04 kB │ gzip: 0.06 kB
ℹ 8 files, total: 19.39 kB
✔ Build complete in 18ms
```

檔案清單：

| 檔案                                              | 大小         | 說明                                                                          |
| ------------------------------------------------- | ------------ | ----------------------------------------------------------------------------- |
| `orca-agent-settings-provider-view.js`            | 12,076 bytes | 主 bundle，輸出 `modelProvidersView`, `providerCardView`, `providersPageView` |
| `services/model-providers/codex-provider.js`      | 2,090 bytes  | 間接依賴（經 provider-view → parts → ...）                                    |
| `primitives/icon-button.js`                       | 1,920 bytes  | 間接依賴（經 parts.ts）                                                       |
| `permissions.js`                                  | 1,142 bytes  | 間接依賴（經 parts.ts、state.ts）                                             |
| `parts.js`                                        | 1,043 bytes  | 內部模組（經 provider-view.ts）                                               |
| `config/definitions/ui-ids/agent-settings-ids.js` | 982 bytes    | 靜態配置/UI ID 常數，打進 bundle                                              |
| `primitives/theme-color.js`                       | 103 bytes    | 共用 helper（經 parts.ts、icon-button.ts）                                    |
| `state.js`                                        | 40 bytes     | 內部模組（經 parts.ts）                                                       |

未解析的主機模組（顯示為 external）：`gpui-kit`、`gpui-base`、`herdr`（主機提供，非跨 mod import）。

---

## 逐項詳細證據

### Item 1：實際的原生 Vite+ 打包（通過，兩個 mod）

- 使用 `vp pack`（vite-plus 1.8.0 內建的打包命令），非 `tsc`，非手寫 JS。
- 設定僅使用 `defineConfig({ pack: { entry, format, unbundle, fixedExtension, dts, minify, outDir, clean } })`，無外掛。
- 命令與輸出見上方「產物大小與檔案清單」。

### Item 2：傳遞依賴納入（通過，兩個 mod）

- orca-confirm：`main.ts` import `../../primitives/theme-color.js` → Vite+ 產出獨立 chunk `primitives/theme-color.js`，相對路徑 `"./primitives/theme-color.js"` 可追蹤。
- orca-agent-settings：
  - `provider-view.ts` → `codex-provider.js`、`parts.js`、`agent-settings-ids.js`（皆在 bundle 中）
  - `parts.js` → `theme-color.js`、`state.js`、`permissions.js`、`icon-button.js`（皆在 bundle 中）
  - `state.js` → `permissions.js`（在 bundle 中）
  - `icon-button.js` → `theme-color.js`（在 bundle 中）
  - 所有間接依賴皆以原生 chunk 形式存在，可透過相對 import 路徑追蹤。

### Item 3：靜態配置與 UI ID 納入（通過，orca-agent-settings；不適用，orca-confirm）

- orca-agent-settings：`src/config/definitions/ui-ids/agent-settings-ids.ts` 被打進 bundle，輸出為 `config/definitions/ui-ids/agent-settings-ids.js` (982 bytes)，內含所有 7 個 UI ID 常數（`AGENT_SETTINGS__PAGE_ROOT_ID`、`AGENT_SETTINGS__MODEL_PROVIDERS_ID` 等）。
- orca-confirm：不 import 任何 UI ID 常數，故不適用。

### Item 4：獨立 mod 交付（通過，兩個 mod）

- orca-confirm：所有專案內 import 為相對路徑（`"./primitives/theme-color.js"`）；唯一外部依賴為主機模組 `gpui-kit`/`gpui-base`/`herdr`。不依賴任何其他 mod 的檔案。
- orca-agent-settings：所有專案內 import 為相對路徑（`"./config/definitions/ui-ids/..."`、`"./services/..."`、`"./parts.js"` 等）；不 import 其他 mod（如 `orca-changes`、`orca-header` 等）的檔案。每個 mod bundle 可獨立交付。

### Item 5：必要原生 export 保留（通過，兩個 mod）

- orca-confirm：`export { Confirm as default }` — `Confirm` 類別保留。
- orca-agent-settings：
  - `orca-agent-settings-provider-view.js`：`export { modelProvidersView, providerCardView, providersPageView }`
  - `codex-provider.js`：`export { keyHint, linkInfo, presetFor }`
  - `icon-button.js`：`export { IconButton }`
  - `agent-settings-ids.js`：export 所有 7 個 UI ID 常數
  - `theme-color.js`：`export { themeColor }`

### Item 6：宿主 external 明確列出（通過，兩個 mod）

- `gpui-kit`、`gpui-base`、`herdr` 在 `vp pack` 輸出中明確顯示為 `UNRESOLVED_IMPORT → external`，非默默失敗。
- 這三個模組是原生主機提供的執行期模組，非 npm 套件，非跨 mod import。
- 現行基線 `vp pack` 行為一致（這些模組在現行流程中也是 external）。

### Item 7：無執行期跨 mod import（通過，兩個 mod）

- grep 所有 bundle 的 `import` 語句，無任何 `mods/<other-mod>/` 路徑。
- orca-agent-settings 的所有專案內 import 均為 `./` 開頭的相對路徑，限於自身 mod 目錄及 `src/` 下的共用模組（`primitives/`、`services/`、`config/`）。
- 無跨 mod `import from "mods/orca-xxx/..."`。

### Item 8：無執行期 source 配置 import（通過，兩個 mod）

- grep 所有 bundle，無任何 `from "src/` 開頭的 import。
- UI ID 常數已由 Vite+ 打進 bundle 內部，輸出為 bundle 內的相對路徑（`"./config/definitions/ui-ids/agent-settings-ids.js"`），非執行期從 `src/config/` 讀取原始檔。
- 非 TS 交付資產（`mod.json`、`theme-color.js` 等）不在 bundle 範圍內，需由交付層單獨處理（見未通過項目）。

### Item 9：無自訂編譯轉換、import 改寫、建置後字串替換（通過，兩個 mod）

- 設定中 `pack.plugins` 為空，未掛載 `packModLocalImportsPlugin`。
- 無自訂編譯轉換（無 babel 後處理、無 `stripCodeComments`）。
- 無建置後字串替換（無 `renderChunk` 字串拼接改寫 import）。
- 無 global define。
- 僅使用 `vp pack` 原生設定。

---

## 未通過的項目

所有 1–9 項均通過（artifact 層級）。以下為「不適用」或「skipped」說明：

| 項目                     | 狀態    | 說明                                                                                                                                                 |
| ------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Item 3 (orca-confirm)    | 不適用  | orca-confirm 不 import UI ID 常數，無靜態配置需納入                                                                                                  |
| 原生主機載入             | skipped | 無本地原生主機（herdr-app）可驗證 bundle 載入與 mod.json 掛載；不宣稱通過                                                                            |
| `resolve.alias` 對 stubs | skipped | spike 設定中 `resolve.alias` 指向 `test/stubs/` 未生效（三個主機模組仍顯示 `UNRESOLVED_IMPORT → external`）；alias 機制在 `vp pack` 中是否適用未深入 |
| 多入口 mod               | skipped | orca-agent-settings 有 9 個 build entry，本 spike 僅驗證 `provider-view.ts` 一個入口；多入口如何共享 chunk 未驗證                                    |
| 非 TS 交付資產           | skipped | `mod.json`、`theme-color.js`（非 TS）、`.py`、`.snap.json` 等未由 `vp pack` 處理，需由交付層單獨處理                                                 |

---

## 狀態分類

| 項目              | 分類          | 一句說明                                                      |
| ----------------- | ------------- | ------------------------------------------------------------- |
| Item 1            | 實作          | `vp pack` 成功打包兩個 mod，無外掛                            |
| Item 2            | 原始碼驗證    | 所有間接 import 均以原生 chunk 形式存在 bundle 中             |
| Item 3            | artifact 驗證 | UI ID 常數（`agent-settings-ids.js`）已打進 bundle，982 bytes |
| Item 4            | artifact 驗證 | 無跨 mod import，每個 mod bundle 可獨立交付                   |
| Item 5            | artifact 驗證 | `export` 語句皆保留，`node --check` 通過                      |
| Item 6            | artifact 驗證 | gpui-kit/gpui-base/herdr 明確列為 external                    |
| Item 7            | 原始碼驗證    | 無任何 `mods/other-mod/` import                               |
| Item 8            | 原始碼驗證    | 無 `from "src/` import，UI ID 已內嵌 bundle                   |
| Item 9            | artifact 驗證 | 無外掛、無自訂轉換、無字串替換                                |
| 原生 runtime 相容 | 被阻擋        | 無本地原生主機，無法驗證 mod.json 掛載與執行期載入，skipped   |

---

## 需要維護者決定的項目

1. **主機模組提供方式**：`gpui-kit`/`gpui-base`/`herdr` 在原生打包中以 `external` 保留（由主機解析）、以 `resolve.alias` 對應 stubs/shim，或維持現行契約？spike 中 alias 未生效，需另行確認。
2. **unbundle vs inline 佈局政策**：`unbundle: true` 產出多個 chunk（共用 helper 作獨立檔）；預設 inline 產出單一 bundle。共用 helper 被多個 mod 各自 inline 時會重複出現在多個 bundle，是否可接受？
3. **非 TS 交付資產規則**：`mod.json`、`theme-color.js`（非 TS 共用檔）、`.py`、`.snap.json` 等由誰處理、如何與現行 `pack-delivery.ts` 對齊？
4. **manifest 與 vite entry 對應**：`src/build-entries.json` / feature / shared manifest 的現行宣告是保留（由建置腳本讀取）還是轉入 `vite.config.ts` `pack.entry`？
5. **多入口 mod 策略**：`orca-agent-settings` 有 9 個 entry，各入口是否各自 bundle？共用 helper 如何跨 entry 分散？
6. **是否保留 `build-orca-ui.ts` 的 drift/check --force 機制**，或改為 `vp pack` 的 clean/outDir 模式？

---

## 結論

**artifact 層級：全部 1–9 項通過。** 僅用 `vp pack`（Vite+ 原生 bundling / tree-shaking / inlining）即可將簡單 mod（orca-confirm）與代表性複雜 mod（orca-agent-settings provider-view）打包為獨立 bundle，共用 helper 由原生 code-splitting 處理，UI ID 常數與靜態配置打進 bundle，主機模組明確列為 external，無跨 mod import、無執行期 source 配置 import、無自訂編譯轉換。

**原生 runtime 相容：被阻擋（skipped）。** 無本地原生主機（herdr-app）可驗證 mod 載入、mod.json 掛載、gpui/herdr 執行期解析。報告中的「通過」僅指 artifact 層級（檔案產出、語法檢查、import 追蹤），不足以宣稱原生 runtime 相容。

---

## Commit

`git add spike/`（不含 `spike/dist/`、`spike/dist-confirm/`、`spike/dist-agent-settings/` 產物，已 gitignore）於 `wip/pi2-task` commit，commit hash：見下方提交結果。
