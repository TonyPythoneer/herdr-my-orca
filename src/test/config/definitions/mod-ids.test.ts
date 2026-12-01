import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import * as modIds from "../../../../src/config/definitions/mod-ids.js";

const deployedMods = (): string[] =>
  readdirSync("mods", { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(`mods/${entry.name}/mod.json`))
    .map((entry) => entry.name);

test("every mod id constant names a deployed mod manifest and every deployed mod has one", () => {
  assert.deepEqual(Object.values(modIds).sort(), deployedMods().sort());
});

test("every mod referenced by layouts/orca.json has a constant", () => {
  const referenced = [...readFileSync("layouts/orca.json", "utf8").matchAll(/"mod": "([^"]+)"/g)];
  const known = new Set<string>(Object.values(modIds));
  for (const [, id] of referenced) assert.ok(known.has(id), id);
});
