import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import { staticAssetSources } from "../../vite-plus/tasks/deploy/static-assets.js";

test("static delivery assets have one src owner and preserve default output bytes", () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const sources = staticAssetSources(root);
  assert.equal(sources.size, 190);
  for (const [output, source] of sources)
    if (output !== "mods/orca-assets/resources.json")
      assert.deepEqual(readFileSync(source), readFileSync(`${root}/${output}`), output);
});
