import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  APP_DEFAULT,
  assertUniqueAppOutputs,
  deriveAppModuleOutput,
  deriveAppModuleName,
  appModIds,
  sourceAppModuleOutput,
  validateAppConfig,
} from "../../config/definitions/app.js";
import { loadManifests } from "../../vite-plus/tasks/deploy/orca-ui-manifests.js";

test("app config defaults and validates name and prefix", () => {
  assert.deepEqual(validateAppConfig(APP_DEFAULT), { app_name: "Orca", app_prefix: "orca" });
  assert.deepEqual(validateAppConfig({ app_name: "Brain", app_prefix: "brain" }), {
    app_name: "Brain",
    app_prefix: "brain",
  });
});

test("app config rejects invalid names, prefixes and reserved prefixes", () => {
  for (const appConfig of [
    { app_name: " ", app_prefix: "orca" },
    { app_name: "Demo", app_prefix: "" },
    { app_name: "Demo", app_prefix: "Brain" },
    { app_name: "Demo", app_prefix: "oauth--gui" },
    { app_name: "Demo", app_prefix: "herdr" },
  ])
    assert.throws(() => validateAppConfig(appConfig), TypeError);
});

test("app outputs reject exact and case-insensitive path collisions", () => {
  assert.doesNotThrow(() => assertUniqueAppOutputs(["mods/orca-files/main.js"]));
  assert.throws(
    () => assertUniqueAppOutputs(["mods/orca-files/main.js", "MODS/ORCA-FILES/MAIN.JS"]),
    /app output collision/,
  );
});

test("app prefix derives module names and paths without changing fixed paths", () => {
  const appConfig = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
  const definitions = { MOD__ORCA_FILES_ID: "orca-files" };
  assert.equal(deriveAppModuleName(APP_DEFAULT, "orca-files"), "orca-files");
  assert.equal(deriveAppModuleName(appConfig, "orca-files"), "brain-files");
  assert.equal(
    deriveAppModuleOutput(appConfig, "mods/orca-files/main.js"),
    "mods/brain-files/main.js",
  );
  assert.equal(deriveAppModuleOutput(appConfig, "mods/orca-files/"), "mods/brain-files/");
  assert.equal(deriveAppModuleOutput(appConfig, "layouts/orca.svg"), "layouts/orca.svg");
  assert.equal(
    sourceAppModuleOutput(appConfig, "mods/brain-files/main.js"),
    "mods/orca-files/main.js",
  );
  assert.deepEqual(appModIds(appConfig, definitions), { MOD__ORCA_FILES_ID: "brain-files" });
});

test("manifest delivery rows retain defaults and derive alternate mod paths", () => {
  const appConfig = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
  const defaults = loadManifests({ appConfig: APP_DEFAULT });
  const alternate = loadManifests({ appConfig });
  assert.ok(defaults.table.has("mods/orca-files/main.js"));
  assert.ok(alternate.table.has("mods/brain-files/main.js"));
  assert.ok(alternate.table.has("mods/brain-agent-launch-options/pi-provider.js"));
  assert.equal(
    alternate.table.get("mods/brain-agent-launch-options/mod-ids.js")?.packId,
    ".vite/product/mod-ids",
  );
  assert.ok(
    alternate.entries.entries.some(
      ({ id, output }) =>
        id === "brain-agent-launch-options-pi-provider" &&
        output === "mods/brain-agent-launch-options/pi-provider.js",
    ),
  );
});
