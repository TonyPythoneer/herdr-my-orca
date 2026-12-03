import { expect, test } from "vite-plus/test";
import { APP_PREFIX } from "../../config/definitions/app.js";
import {
  MOD__AGENT_SETTINGS_ID,
  MOD__CONTEXT_MENU_ID,
  MOD__UI_PICKER_ID,
  MOD__WELCOME_PAGE_ID,
} from "../../config/definitions/mod-ids.js";
import { modManifestFiles } from "../../vite-plus/config/mod-manifests.js";

test("typed mod metadata generates the host manifest inventory", () => {
  const files = modManifestFiles();
  expect(files.size).toBe(25);
  expect(JSON.parse(String(files.get(`mods/${MOD__AGENT_SETTINGS_ID}/mod.json`)))).toEqual({
    place: "none",
    focusable: true,
  });
  expect(JSON.parse(String(files.get(`mods/${MOD__CONTEXT_MENU_ID}/mod.json`)))).toEqual({
    place: "none",
    overlay: { width: 240 },
  });
  expect(JSON.parse(String(files.get(`mods/${MOD__WELCOME_PAGE_ID}/mod.json`)))).toEqual({
    place: "none",
    title: "Landing",
    focusable: false,
  });
  expect(JSON.parse(String(files.get(`mods/${MOD__UI_PICKER_ID}/mod.json`)))).toEqual({
    place: "none", title: "UI Picker", overlay: { kind: "window", width: 0.9999, height: 0.9999, frame: "none", at: { x: 0, y: 0 } },
  });
  for (const [path, bytes] of files) {
    expect(path).toMatch(new RegExp(`^mods/${APP_PREFIX}-[^/]+/mod\\.json$`));
    expect(JSON.parse(String(bytes)).place).toBe("none");
  }
});
