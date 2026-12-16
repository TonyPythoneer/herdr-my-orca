import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import {
  PRODUCT_ASSET__BOT_SVG,
  PRODUCT_ASSET__BRAIN_SVG,
  PRODUCT_ASSET__USAGE_STATS_BAR_CHART_SVG,
  PRODUCT_ASSET__USAGE_STATS_LINE_CHART_SVG,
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
} from "@/settings/definitions/product-assets";
import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import { staticAssetSources } from "@/vite-plus/tasks/deploy/static-assets";

const strokeWidthOverrides = [
  [PRODUCT_ASSET__BRAIN_SVG, "brain", "2.25"],
  [PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG, "chevron-left", "1.5"],
  [PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG, "chevron-right", "1.5"],
  [PRODUCT_ASSET__FILES_RIGHT_SIDEBAR_HEADER_SVG, "files", "1.5"],
  [PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_PROJECTS_SVG, "folder-plus", "1.75"],
  [PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG, "folder-plus", "2.25"],
  [PRODUCT_ASSET__GIT_BRANCH_RIGHT_SIDEBAR_HEADER_SVG, "git-branch", "1.5"],
  [PRODUCT_ASSET__LIST_CHECKS_RIGHT_SIDEBAR_HEADER_SVG, "list-check", "1.5"],
  [PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG, "arrows-diagonal-minimize-2", "1.5"],
  [PRODUCT_ASSET__MONITOR_SVG, "device-desktop", "1.5"],
  [PRODUCT_ASSET__PANEL_LEFT_CLOSE_SVG, "layout-sidebar-left-collapse", "1.5"],
  [PRODUCT_ASSET__PANEL_LEFT_OPEN_SVG, "layout-sidebar-left-expand", "1.5"],
  [
    PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG,
    "layout-sidebar-right-collapse",
    "1.5",
  ],
  [PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG, "layout-sidebar-right-expand", "1.5"],
  [PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG, "plug", "1.5"],
  [PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG, "plus", "1.75"],
  [PRODUCT_ASSET__PLUS_HEADER_SVG, "plus", "1.5"],
  [PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG, "plus", "2.25"],
  [PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG, "rotate", "1.7"],
  [PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG, "search", "1.5"],
  [PRODUCT_ASSET__SERVER_SVG, "server", "1.5"],
  [PRODUCT_ASSET__SIDEBAR_SVG, "layout-sidebar", "1.5"],
  [PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG, "adjustments-horizontal", "2.25"],
  [PRODUCT_ASSET__SQUARE_PEN_SIDEBAR_PROJECTS_SVG, "edit", "1.75"],
  [PRODUCT_ASSET__WORKFLOW_RIGHT_SIDEBAR_HEADER_SVG, "topology-star-3", "1.5"],
  [PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG, "bolt", "1.7"],
] as const;

const transformedLibraryAssets = new Set<string>(strokeWidthOverrides.map(([output]) => output));

const root = fileURLToPath(new URL("../../../", import.meta.url));

const mappedIconNames = [
  ["bot", "robot"],
  ["case-sensitive", "letter-case"],
  ["chevrons-down-up", "arrows-minimize"],
  ["chevrons-up-down", "arrows-vertical"],
  ["circle-alert", "alert-circle"],
  ["circle-help", "help-circle"],
  ["circle-slash", "circle-off"],
  ["ellipsis", "dots"],
  ["file-archive", "file-zip"],
  ["file-axis-3d", "file-3d"],
  ["file-box", "box"],
  ["file-braces", "braces"],
  ["file-chart-column", "file-analytics"],
  ["file-cog", "file-settings"],
  ["file-image", "photo"],
  ["file-key", "key"],
  ["file-sliders", "file-settings"],
  ["file-terminal", "file-code"],
  ["file-type", "file-text"],
  ["file-video", "video"],
  ["git-branch-plus", "git-branch"],
  ["git-commit-horizontal", "git-commit"],
  ["hand", "hand-stop"],
  ["hard-drive", "server"],
  ["list-checks", "list-check"],
  ["list-collapse", "layout-list"],
  ["list-filter", "filter"],
  ["loader-circle", "loader-2"],
  ["maximize-2", "arrows-diagonal"],
  ["message-square-plus", "message-plus"],
  ["house", "home"],
  ["minimize-2", "arrows-diagonal-minimize-2"],
  ["monitor", "device-desktop"],
  ["panel-bottom-close", "layout-bottombar-collapse"],
  ["panel-left-close", "layout-sidebar-left-collapse"],
  ["panel-left-open", "layout-sidebar-left-expand"],
  ["panel-right-close", "layout-sidebar-right-collapse"],
  ["panel-right-open", "layout-sidebar-right-expand"],
  ["panels-top-left", "layout-dashboard"],
  ["pin-off", "pinned-off"],
  ["refresh-cw", "refresh"],
  ["rotate-ccw", "rotate"],
  ["rotate-cw", "rotate-clockwise"],
  ["save", "device-floppy"],
  ["shield-alert", "shield-exclamation"],
  ["sidebar", "layout-sidebar"],
  ["sliders-horizontal", "adjustments-horizontal"],
  ["square-pen", "edit"],
  ["square-split-vertical", "layout-columns"],
  ["square-terminal", "terminal-2"],
  ["terminal-square", "terminal-2"],
  ["text-select", "text-recognition"],
  ["triangle-alert", "alert-triangle"],
  ["undo", "arrow-back-up"],
  ["whole-word", "letter-w"],
  ["workflow", "topology-star-3"],
  ["zap", "bolt"],
  ["memory-stick", "cpu"],
  ["trash-2", "trash"],
] as const;

const uniqueMappedIconNames = [...new Map(mappedIconNames.map((row) => [row[0], row])).values()];

test.for(uniqueMappedIconNames)("Tabler outline provides the %s icon as %s", ([base, tabler]) => {
  assert.ok(
    existsSync(join(root, `node_modules/@tabler/icons/icons/outline/${tabler}.svg`)),
    `Tabler outline icon is missing: ${tabler}`,
  );
});

test("static delivery assets have one src owner per delivered path", () => {
  const sources = staticAssetSources(root);
  assert.equal(sources.size, 167);
  for (const [output, tabler] of [
    [PRODUCT_ASSET__USAGE_STATS_LINE_CHART_SVG, "wave-sine"],
    [PRODUCT_ASSET__USAGE_STATS_BAR_CHART_SVG, "player-pause"],
  ])
    assert.equal(
      sources.get(output),
      join(root, `node_modules/@tabler/icons/icons/outline/${tabler}.svg`),
    );
  assert.equal(
    sources.get(PRODUCT_ASSET__BOT_SVG),
    join(root, "node_modules/@tabler/icons/icons/outline/robot.svg"),
  );
  assert.equal(
    sources.get(PRODUCT_ASSET__BOT_SVG),
    join(root, "node_modules/@tabler/icons/icons/outline/robot.svg"),
  );
  assert.equal(
    sources.get(PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG),
    join(root, "node_modules/@tabler/icons/icons/outline/home.svg"),
  );
  for (const [output, source] of sources) {
    if (Buffer.isBuffer(source)) {
      assert.ok(transformedLibraryAssets.has(output), output);
      continue;
    }
    if (
      output.startsWith(PRODUCT_ASSET_PREFIX__ASSETS) &&
      /\.(?:svg|png)$/.test(output) &&
      !source.includes("/src/app/assets/")
    ) {
      assert.ok(source.includes("/node_modules/@tabler/icons/icons/outline/"), output);
    } else assert.ok(source.startsWith(join(root, "src/")), output);
  }
});

test.for(strokeWidthOverrides)(
  "%s keeps its historical stroke width on the Tabler %s icon",
  ([output, icon, strokeWidth]) => {
    const source = staticAssetSources(root).get(output);
    assert.ok(Buffer.isBuffer(source), `${output} should be transformed from Tabler source bytes`);
    const original = readFileSync(
      join(root, `node_modules/@tabler/icons/icons/outline/${icon}.svg`),
      "utf8",
    );
    assert.equal(
      source.toString(),
      original.replace('stroke-width="2"', `stroke-width="${strokeWidth}"`),
    );
  },
);
