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

export function assertAppNaming({
  app_name,
  app_prefix,
}: {
  app_name: string;
  app_prefix: string;
}): void {
  assert.ok(app_name.trim(), "app_name must be a non-empty string");
  assert.match(
    app_prefix,
    /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
    "app_prefix must be lower-case ASCII words separated by single hyphens",
  );
  assert.ok(!reservedPrefixes.has(app_prefix), `app_prefix is reserved: ${app_prefix}`);
}

export function validateConfig(root?: string): ConfigValidation {
  try {
    assertAppNaming({ app_name: APP_NAME, app_prefix: APP_PREFIX });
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
