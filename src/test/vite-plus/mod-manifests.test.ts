import { expect, test } from "vite-plus/test";
import { APP_PREFIX } from "@/settings/definitions/app";
import {
  FREEBUFF__GO_TO_COMMAND,
  FREEBUFF__IMPORT_COMMAND,
  modManifestFiles,
} from "@/vite-plus/config/mod-manifests";

test("the merged delivery has exactly one native UI manifest", () => {
  const files = modManifestFiles();
  const path = `mods/${APP_PREFIX}/mod.json`;
  expect([...files.keys()]).toEqual([path]);
  expect(JSON.parse(String(files.get(path)))).toEqual({
    place: "none",
    focusable: true,
    overlay: { width: 240 },
    palette: [
      {
        title: "Go to Freebuff with a script in paste",
        command: FREEBUFF__GO_TO_COMMAND,
        group: "Usage",
        words: "open freebuff usage page copy export script tokens console clipboard",
      },
      {
        title: "Import Freebuff Stats from Clipboard",
        command: FREEBUFF__IMPORT_COMMAND,
        group: "Usage",
        words: "freebuff share import clipboard usage tokens stats save",
      },
    ],
  });
});

test("exposes the DevTools launcher only in the debug profile", () => {
  const production = JSON.parse(String(modManifestFiles("production").values().next().value));
  const profiling = JSON.parse(String(modManifestFiles("profiling").values().next().value));
  const debug = JSON.parse(String(modManifestFiles("debug").values().next().value));

  expect(production.palette.map((entry: { command: string }) => entry.command)).toEqual([
    FREEBUFF__GO_TO_COMMAND,
    FREEBUFF__IMPORT_COMMAND,
  ]);
  expect(profiling.palette).toEqual(production.palette);
  expect(debug.palette).toEqual([
    ...production.palette,
    {
      title: "Orca DevTools",
      command: `${APP_PREFIX}.header--devtools`,
      group: "Developer",
      words: "debug inspect ui components builders",
    },
  ]);
});
