import assert from "node:assert/strict";
import { deriveAppModuleOutput, type AppConfig } from "../../config/definitions/app.js";
import * as MOD_IDS from "../../config/definitions/mod-ids.js";

const MOD_DEFAULTS: Record<string, Record<string, unknown>> = {
  [MOD_IDS.MOD__ORCA_AGENT_SETTINGS_ID]: { place: "none", focusable: true },
  [MOD_IDS.MOD__ORCA_CONTEXT_MENU_ID]: { place: "none", overlay: { width: 240 } },
  [MOD_IDS.MOD__ORCA_DIFF_ID]: { place: "none", title: "Diff" },
  [MOD_IDS.MOD__ORCA_FLOATING_WORKSPACE_ID]: { place: "none", title: "Floating Workspace" },
  [MOD_IDS.MOD__ORCA_HEADER_ID]: { place: "none", title: "Tabs" },
  [MOD_IDS.MOD__ORCA_NEW_TAB_MENU_ID]: {
    place: "none",
    overlay: { kind: "popup", at: "center", width: 288 },
  },
  [MOD_IDS.MOD__ORCA_PANE_HEADER_ID]: {
    place: "none",
    title: "Pane header",
    overlay: { kind: "popup", width: 300 },
  },
  [MOD_IDS.MOD__ORCA_SIDEBAR_PROJECTS_ID]: {
    place: "none",
    title: "Spaces",
    focusable: true,
    cloned_from: { name: "t3-spaces", version: "0.1.10" },
  },
  [MOD_IDS.MOD__ORCA_SPLIT_MENU_ID]: {
    place: "none",
    title: "Split Terminal",
    overlay: { kind: "popup", at: "center", width: 380, height: 420 },
  },
  [MOD_IDS.MOD__ORCA_WELCOME_PAGE_ID]: { place: "none", title: "Landing", focusable: false },
  [MOD_IDS.MOD__ORCA_WORKSPACE_SETTINGS_ID]: { place: "none", title: "Nav" },
};

export function modManifestFiles(appConfig: AppConfig): Map<string, Buffer> {
  const ids: string[] = Object.values(MOD_IDS);
  assert.equal(new Set(ids).size, ids.length, "mod IDs must be unique");
  const idSet = new Set(ids);
  for (const id of Object.keys(MOD_DEFAULTS))
    assert.ok(idSet.has(id), `unknown mod metadata: ${id}`);
  return new Map(
    ids.map((id) => [
      `${deriveAppModuleOutput(appConfig, `mods/${id}/`)}mod.json`,
      Buffer.from(`${JSON.stringify(MOD_DEFAULTS[id] ?? { place: "none" }, null, 2)}\n`),
    ]),
  );
}
