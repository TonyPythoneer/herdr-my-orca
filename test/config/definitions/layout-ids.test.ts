import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import * as layoutIds from "../../../src/config/definitions/layout-ids.js";

test("every layout id constant names a node in layouts/orca.json", () => {
  const layout = readFileSync("layouts/orca.json", "utf8");
  for (const id of Object.values(layoutIds)) assert.ok(layout.includes(`"id": "${id}"`), id);
});
