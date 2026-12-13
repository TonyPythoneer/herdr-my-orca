import { expect, test } from "vite-plus/test";
import { APP_PREFIX } from "@/settings/definitions/app";
import { modManifestFiles } from "@/vite-plus/config/mod-manifests";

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

test("exposes the DevTools launcher only in the debug profile", () => {
  const production = JSON.parse(String(modManifestFiles("production").values().next().value));
  const profiling = JSON.parse(String(modManifestFiles("profiling").values().next().value));
  const debug = JSON.parse(String(modManifestFiles("debug").values().next().value));

  expect(production.palette).toBeUndefined();
  expect(profiling.palette).toBeUndefined();
  expect(debug.palette).toEqual([
    {
      title: "Orca DevTools",
      command: `${APP_PREFIX}.header--devtools`,
      group: "Developer",
      words: "debug inspect ui components builders",
    },
  ]);
});
