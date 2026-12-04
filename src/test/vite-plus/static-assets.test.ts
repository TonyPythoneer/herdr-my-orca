import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import { PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG } from "../../config/definitions/product-assets.js";
import { MOD__BOTTOM_STATUS_BAR_ID } from "../../config/definitions/mod-ids.js";
import { staticAssetSources } from "../../vite-plus/tasks/deploy/static-assets.js";

test("static delivery assets have one src owner per delivered path", () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const sources = staticAssetSources(root);
  assert.equal(sources.size, 216);
  assert.equal(
    sources.get(PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG),
    join(root, "src/assets/house--sidebar-projects.svg"),
  );
  for (const [output, source] of sources) {
    if (
      output.includes("-assets/") &&
      /\.(?:svg|png)$/.test(output) &&
      !source.includes("/src/assets/")
    ) {
      assert.ok(source.includes("/node_modules/lucide-static/icons/"), output);
    } else assert.ok(source.startsWith(join(root, "src/")), output);
  }
  assert.equal(
    sources.get(`mods/${MOD__BOTTOM_STATUS_BAR_ID}/claude-statusline.sh`),
    join(root, "src/services/usage/claude-statusline.sh"),
  );
});
