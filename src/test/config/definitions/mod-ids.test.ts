import assert from "node:assert/strict";
import { isCoreRole } from "../../../config/definitions/core-mod-roles.js";
import { APP_PREFIX } from "../../../config/definitions/app.js";
import { existsSync, readdirSync } from "node:fs";
import { test } from "vite-plus/test";
import * as modIds from "../../../../src/config/definitions/mod-ids.js";
import { MAIN_LAYOUT } from "../../../../src/config/layouts/main.js";

const deliveredMods = new URL("../../../../dist/mods/", import.meta.url);

const deployedMods = (): string[] =>
  readdirSync(deliveredMods, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(new URL(`${entry.name}/mod.json`, deliveredMods)),
    )
    .map((entry) => entry.name);

test("every physical mod id constant has exactly one deployed mod manifest", () => {
  assert.deepEqual(
    Object.values(modIds)
      .filter((id) => !isCoreRole(id))
      .sort(),
    deployedMods().sort(),
  );
});

test(`every mod referenced by layouts/${APP_PREFIX}.json has a constant`, () => {
  const referenced = [...JSON.stringify(MAIN_LAYOUT).matchAll(/"mod":"([^"]+)"/g)];
  const known = new Set<string>(Object.values(modIds));
  for (const [, id] of referenced) assert.ok(known.has(id), id);
});
