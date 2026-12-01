import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import { APP_DEFAULT, validateAppConfig } from "../../config/definitions/app.js";
import { ORCA_LAYOUT } from "../../config/layouts/orca.js";
import { THEMES } from "../../config/themes/index.js";
import {
  assertKeyReferences,
  assertLayoutReferences,
  staticConfigFiles,
} from "../../vite-plus/tasks/deploy/static-config.js";

test("canonical static definitions preserve the default host files", () => {
  const { files, sources } = staticConfigFiles();
  for (const path of [
    "layouts/orca.json",
    "keys.json",
    "programs.json",
    "settings.json",
    "themes/atom-one-dark.json",
    "themes/orca-dark.json",
    "themes/orca-light.json",
  ])
    assert.deepEqual(
      JSON.parse(String(files.get(path))),
      JSON.parse(readFileSync(path, "utf8")),
      path,
    );
  assert.deepEqual(sources, new Map([["layouts/orca.svg", "layouts/orca.svg"]]));
});

test("alternate app prefixes derive layout, theme, mod, and shortcut references", () => {
  const app = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
  const { files, sources } = staticConfigFiles(app);
  const layout = JSON.parse(String(files.get("layouts/brain.json")));
  const keys = JSON.parse(String(files.get("keys.json")));

  assert.ok(files.has("themes/brain-dark.json"));
  assert.ok(files.has("themes/brain-light.json"));
  assert.ok(files.has("themes/atom-one-dark.json"));
  assert.ok(!files.has("layouts/orca.json"));
  assert.equal(layout.theme, "brain-dark");
  assert.equal(layout.preview, "layouts/brain.svg");
  assert.equal(layout.terminal_menu, "brain-context-menu");
  assert.equal(layout.children[0].content.mod, "brain-header");
  assert.ok(keys["layout:brain"]);
  assert.equal(keys.global["cmd-t"], "brain-header.new-tab");
  assert.equal(keys["layout:brain"]["ctrl-shift-s"], "mod.open:brain-split-menu");
  assert.equal(keys.global["cmd-q"], "app.quit");
  assert.deepEqual(sources, new Map([["layouts/brain.svg", "layouts/orca.svg"]]));
});

test("static references reject unknown IDs, themes, product mods, and shortcut targets", () => {
  const themes = new Set(Object.keys(THEMES));
  const badTheme = { ...ORCA_LAYOUT, theme: "orca-missing" };
  const badMod = { ...ORCA_LAYOUT, terminal_menu: "orca-missing" };
  const badId = { ...ORCA_LAYOUT, children: [...ORCA_LAYOUT.children, { id: "unknown-id" }] };
  const collidingApp = validateAppConfig({ app_name: "Atom One", app_prefix: "atom-one" });
  assert.throws(() => staticConfigFiles(collidingApp), /app output collision/);
  assert.throws(() => staticConfigFiles(APP_DEFAULT, ["keys.json"]), /app output collision/);
  assert.throws(
    () => assertLayoutReferences(badId, APP_DEFAULT, themes),
    /unknown static layout id/,
  );
  assert.throws(
    () => assertLayoutReferences(badTheme, APP_DEFAULT, themes),
    /unknown layout theme/,
  );
  assert.throws(
    () => assertLayoutReferences(badMod, APP_DEFAULT, themes),
    /unknown terminal menu mod/,
  );
  assert.throws(
    () => assertKeyReferences({ global: { "cmd-x": "orca-missing.open" } }, APP_DEFAULT),
    /unknown shortcut mod command/,
  );
});
