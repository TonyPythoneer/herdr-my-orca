# §34 原生打包 spike — 報告（修正版）

範圍：`mods/orca-agent-settings/main.js`（真正的 mod 入口）。
重現：`node spike/verify-agent-settings.mjs`，證據寫入 `spike/evidence/agent-settings.json`。
限制：spike 只驗證 artifact 層級；不宣稱原生載入相容。產物在 `spike/dist/`，已被 `.gitignore` 忽略，不 commit。

## 先前報告的修正

- 舊版測的是 `src/mods/orca-agent-settings/provider-view.ts`，這是元件，不是 mod 的入口。真正的入口是手寫的 `mods/orca-agent-settings/main.js`，沒有 TypeScript 來源。舊版結論不適用，已取代。
- 舊版第 7 項「無任何 `mods/` 參照」只檢查了 `import` 語句，漏掉字串形式的資產路徑。修正見下。
- `mods/orca-assets/` 是純 SVG/PNG 資產資料夾，沒有 `mod.json`，不是 mod。它是共用靜態資產，不是跨 mod 的 JS 依賴。
- 舊版聲稱 `dist/` 證據已 commit；實際上它被忽略，從 git 無法重現。現在改由腳本重現。

## 一次修復（發現的真實缺陷）

打包入口時失敗，三個 MISSING_EXPORT：

- `main.js` 從 `./views.js` 匯入 `rowView`、`editorView`、`uninstallSectionView`。
- `views.js`（由 `views.ts` 生成）已匯出 `agentSettingsListItem`、`agentCommandEditorForm`、`agentUninstallSection`。
- 消費者 `main.js` 沒有跟著改名（AGENTS.md 要求消費者一起更新）。這個缺陷在 `109cb5c` 上就存在，測試沒抓到，因為測試不匯入 `main.js`。

修復：`main.js` 的 1 行 import 加 3 處呼叫點，只改名，參數順序與數量已逐一比對一致。

注意：`docs/naming.md` 這三個改名仍標示 `(pending)`，尚未經 maintainer 核准。這次修復是跟隨 source 目前的名稱，請 maintainer 確認方向。

## 9 項驗證（重現結果）

| #   | 項目                                                  | 結果           | 證據                                                                                                           |
| --- | ----------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | 原生 Vite+ 打包（`vp pack` 1.8.0，無 config，無外掛） | 通過           | exit 0，產出 `main.mjs` 252,362 bytes                                                                          |
| 2   | 傳遞依賴納入                                          | 通過           | 輸入閉包 37 個檔案全部打進單一 bundle，bundle 內無 `./` 內部 import                                            |
| 3   | 靜態配置與 UI ID 納入                                 | 通過           | `agent-settings-ids.js` 在輸入閉包內並已 inline                                                                |
| 4   | 獨立交付（閉包不離開 `mods/orca-agent-settings/`）    | 通過           | `inputClosureStaysInModDir: true`                                                                              |
| 5   | 原生 export 保留                                      | 通過           | export 清單見證據檔 `assets` / `exports`                                                                       |
| 6   | 宿主 external 明確列出                                | 通過           | 只有 `gpui-kit`、`gpui-base`、`herdr` 未解析，皆為宿主提供                                                     |
| 7   | 無執行期跨 mod JS 依賴                                | 通過（修正後） | 無其他 bare import；18 個 `mods/orca-assets/*` 資產參照全部存在，屬共用靜態資產；delivery 輸出含 `orca-assets` |
| 8   | 無執行期 source 配置 import                           | 通過           | bundle 內無 `src/` 指定子                                                                                      |
| 9   | 無自訂編譯轉換、import 改寫、建置後字串替換           | 通過           | `--no-config`，無 plugin，無 define                                                                            |

## 資產參照的細節

- 18 個 `mods/orca-assets/*` 參照：存在，屬共用靜態資產。
- 5 個 `mods/orca-agent-settings/*.svg` 字串：是別名對照表的 **key**，不應存在。對應的 target（`mods/orca-assets/…`）全部存在，所以不是缺檔。
- 這份別名對照表在 `permission-menu.js` 和 `views.js` 各寫一次，是重複實作，應該合併（未處理）。

## 未驗證

- 原生 host 載入與 Herdr 內的實際渲染：本環境無法執行，維持 NOT_VERIFIED。
- 打包後 bundle 的執行期行為。
- 「從乾淨 checkout 重現」：目前證據的 `uncommittedInputs` 非空（`main.js` 修復、spike 檔案尚未 commit），所以還不能宣稱已從 git 重現。commit 後要重跑並確認 `uncommittedInputs` 為空。
- 本機是 Node v26，CI 指定 Node 24。
- `spike/vite.config.ts`（orca-confirm）的舊數字不在本次重跑範圍內，未重新驗證。
