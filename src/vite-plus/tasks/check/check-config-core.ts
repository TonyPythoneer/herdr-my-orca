import assert from "node:assert/strict";
import { APP_NAME, APP_PREFIX, APP_RESERVED_PREFIXES } from "../../../config/definitions/app.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { PANE__COMMAND_ID } from "../../../config/definitions/pane-commands.js";
import { modManifestFiles } from "../../config/mod-manifests.js";
import { loadBuildEntries } from "../deploy/build-manifests.js";
import { staticConfigFiles } from "../deploy/static-config.js";

export type ConfigValidation = {
  errors: string[];
  parsedCount: number;
  modCount: number;
  layoutCount: number;
};

const reservedPrefixes = new Set([
  ...APP_RESERVED_PREFIXES,
  ...[...Object.values(HERDR__COMMAND_ID), ...Object.values(PANE__COMMAND_ID)].map(
    (id) => id.split(".")[0],
  ),
]);

export function assertAppNaming(): void {
  assert.ok(APP_NAME.trim(), "app_name must be a non-empty string");
  assert.match(
    APP_PREFIX,
    /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
    "app_prefix must be lower-case ASCII words separated by single hyphens",
  );
  assert.ok(!reservedPrefixes.has(APP_PREFIX), `app_prefix is reserved: ${APP_PREFIX}`);
}

export function validateConfig(root?: string): ConfigValidation {
  try {
    assertAppNaming();
    loadBuildEntries(root);
    const modules = modManifestFiles();
    const configuration = [...staticConfigFiles().keys()];
    return {
      errors: [],
      parsedCount: modules.size + configuration.filter((path) => path.endsWith(".json")).length,
      modCount: modules.size,
      layoutCount: configuration.filter((path) => /^layouts\/[^/]+\.json$/.test(path)).length,
    };
  } catch (error) {
    return {
      errors: [error instanceof Error ? error.message : String(error)],
      parsedCount: 0,
      modCount: 0,
      layoutCount: 0,
    };
  }
}
