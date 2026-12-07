import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
  PRODUCT_ASSET__FILES_RIGHT_SIDEBAR_HEADER_SVG,
  PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__GIT_BRANCH_RIGHT_SIDEBAR_HEADER_SVG,
  PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__LIST_CHECKS_RIGHT_SIDEBAR_HEADER_SVG,
  PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG,
  PRODUCT_ASSET__MONITOR_SVG,
  PRODUCT_ASSET__PANEL_LEFT_CLOSE_SVG,
  PRODUCT_ASSET__PANEL_LEFT_OPEN_SVG,
  PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG,
  PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG,
  PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG,
  PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG,
  PRODUCT_ASSET__PLUS_HEADER_SVG,
  PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG,
  PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG,
  PRODUCT_ASSET__SERVER_SVG,
  PRODUCT_ASSET__SIDEBAR_SVG,
  PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
  PRODUCT_ASSET__SQUARE_PEN_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__WORKFLOW_RIGHT_SIDEBAR_HEADER_SVG,
  PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG,
} from "@/config/definitions/product-assets";
import { MOD__CORE_ID } from "@/config/definitions/mod-ids";
import { staticAssetSources } from "@/vite-plus/tasks/deploy/static-assets";

const strokeWidthOverrides = [
  [PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG, "chevron-left", "1.5"],
  [PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG, "chevron-right", "1.5"],
  [PRODUCT_ASSET__FILES_RIGHT_SIDEBAR_HEADER_SVG, "files", "1.5"],
  [PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_PROJECTS_SVG, "folder-plus", "1.75"],
  [PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG, "folder-plus", "2.25"],
  [PRODUCT_ASSET__GIT_BRANCH_RIGHT_SIDEBAR_HEADER_SVG, "git-branch", "1.5"],
  [PRODUCT_ASSET__LIST_CHECKS_RIGHT_SIDEBAR_HEADER_SVG, "list-checks", "1.5"],
  [PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG, "minimize-2", "1.5"],
  [PRODUCT_ASSET__MONITOR_SVG, "monitor", "1.5"],
  [PRODUCT_ASSET__PANEL_LEFT_CLOSE_SVG, "panel-left-close", "1.5"],
  [PRODUCT_ASSET__PANEL_LEFT_OPEN_SVG, "panel-left-open", "1.5"],
  [PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG, "panel-right-close", "1.5"],
  [PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG, "panel-right-open", "1.5"],
  [PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG, "plug", "1.5"],
  [PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG, "plus", "1.75"],
  [PRODUCT_ASSET__PLUS_HEADER_SVG, "plus", "1.5"],
  [PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG, "plus", "2.25"],
  [PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG, "rotate-ccw", "1.7"],
  [PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG, "search", "1.5"],
  [PRODUCT_ASSET__SERVER_SVG, "server", "1.5"],
  [PRODUCT_ASSET__SIDEBAR_SVG, "sidebar", "1.5"],
  [PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG, "sliders-horizontal", "2.25"],
  [PRODUCT_ASSET__SQUARE_PEN_SIDEBAR_PROJECTS_SVG, "square-pen", "1.75"],
  [PRODUCT_ASSET__WORKFLOW_RIGHT_SIDEBAR_HEADER_SVG, "workflow", "1.5"],
  [PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG, "zap", "1.7"],
] as const;

const transformedLibraryAssets = new Set<string>(strokeWidthOverrides.map(([output]) => output));

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("static delivery assets have one src owner per delivered path", () => {
  const sources = staticAssetSources(root);
  assert.equal(sources.size, 216);
  assert.equal(
    sources.get(PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG),
    join(root, "node_modules/lucide-static/icons/house.svg"),
  );
  for (const [output, source] of sources) {
    if (Buffer.isBuffer(source)) {
      assert.ok(transformedLibraryAssets.has(output), output);
      continue;
    }
    if (
      output.startsWith(PRODUCT_ASSET_PREFIX__ASSETS) &&
      /\.(?:svg|png)$/.test(output) &&
      !source.includes("/src/assets/")
    ) {
      assert.ok(source.includes("/node_modules/lucide-static/icons/"), output);
    } else assert.ok(source.startsWith(join(root, "src/")), output);
  }
  assert.equal(
    sources.get(`mods/${MOD__CORE_ID}/claude-statusline.sh`),
    join(root, "src/apis/agents/claude-statusline.sh"),
  );
});

test.for(strokeWidthOverrides)(
  "%s keeps its historical stroke width on the Lucide %s icon",
  ([output, icon, strokeWidth]) => {
    const source = staticAssetSources(root).get(output);
    assert.ok(Buffer.isBuffer(source), `${output} should be transformed from Lucide source bytes`);
    const original = readFileSync(
      join(root, `node_modules/lucide-static/icons/${icon}.svg`),
      "utf8",
    );
    assert.equal(
      source.toString(),
      original.replace('stroke-width="2"', `stroke-width="${strokeWidth}"`),
    );
  },
);
