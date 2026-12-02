import { APP_NAME } from "../../config/definitions/app.js";
import { expect, it } from "vite-plus/test";
import { APP_PREFIX } from "../../config/definitions/app.js";
import { KEYS } from "../../config/keys.js";
import { MAIN_LAYOUT } from "../../config/layouts/main.js";
import { THEMES } from "../../config/themes/index.js";
import {
  assertKeyReferences,
  assertLayoutReferences,
  staticConfigFiles,
  type LayoutNode,
} from "../../vite-plus/tasks/deploy/static-config.js";
import { modManifestFiles } from "../../vite-plus/config/mod-manifests.js";

const modOutputs = [...modManifestFiles().keys()].map((path) => path.split("/")[1]);

it(`static host files keep the default ${APP_NAME} layout, theme and key names`, () => {
  const files = staticConfigFiles();
  expect([...files.keys()].sort()).toEqual(
    [
      `layouts/${APP_PREFIX}.json`,
      `layouts/${APP_PREFIX}.svg`,
      "keys.json",
      "programs.json",
      "settings.json",
      ...Object.keys(THEMES).map((name) => `themes/${name}.json`),
    ].sort(),
  );
  expect(Object.keys(KEYS)).toContain(`layout:${APP_PREFIX}`);
  expect(MAIN_LAYOUT.preview).toBe(`layouts/${APP_PREFIX}.svg`);
  expect(MAIN_LAYOUT.theme).toBe(`${APP_PREFIX}-dark`);
});

it("generated layout, theme and key references resolve to delivered definitions", () => {
  const files = staticConfigFiles();
  const layout = JSON.parse(String(files.get(`layouts/${APP_PREFIX}.json`))) as LayoutNode;
  const keys = JSON.parse(String(files.get("keys.json"))) as Record<string, Record<string, string>>;
  const themes = [...files.keys()]
    .filter((path) => path.startsWith("themes/"))
    .map((path) => path.slice("themes/".length, -".json".length));
  expect(themes).toContain(layout.theme);
  expect(modOutputs).toContain(layout.terminal_menu as string);
  expect(() => assertLayoutReferences(layout, new Set(themes))).not.toThrow();
  expect(() => assertKeyReferences(keys)).not.toThrow();
  for (const shortcuts of Object.values(keys))
    for (const command of Object.values(shortcuts))
      if (command.startsWith(`${APP_PREFIX}-`)) expect(modOutputs).toContain(command.split(".")[0]);
});

it("static references reject unknown layout themes and shortcut mods", () => {
  const layout = JSON.parse(
    String(staticConfigFiles().get(`layouts/${APP_PREFIX}.json`)),
  ) as LayoutNode;
  expect(() => assertLayoutReferences(layout, new Set())).toThrow(/unknown layout theme/);
  expect(() =>
    assertKeyReferences({ [`layout:${APP_PREFIX}`]: { "ctrl+x": `${APP_PREFIX}-missing.open` } }),
  ).toThrow(new RegExp(`unknown shortcut mod command: ${APP_PREFIX}-missing.open`));
});
