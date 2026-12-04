import { expect, test } from "vite-plus/test";
import { APP_PREFIX } from "../../config/definitions/app.js";
import { modManifestFiles } from "../../vite-plus/config/mod-manifests.js";

test("the merged delivery has exactly one native UI manifest", () => {
  const files = modManifestFiles();
  const path = `mods/${APP_PREFIX}/mod.json`;
  expect([...files.keys()]).toEqual([path]);
  expect(JSON.parse(String(files.get(path)))).toEqual({
    place: "none",
    focusable: true,
    overlay: { width: 240 },
  });
});
