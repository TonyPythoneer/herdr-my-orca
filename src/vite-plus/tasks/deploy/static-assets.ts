import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { MOD__CORE_ID } from "@/config/definitions/mod-ids";
import * as productAssets from "@/config/definitions/product-assets";

const LIBRARY_ICON_STROKE_WIDTHS = new Map<string, string>([
  [productAssets.PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__FILES_RIGHT_SIDEBAR_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_PROJECTS_SVG, "1.75"],
  [productAssets.PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG, "2.25"],
  [productAssets.PRODUCT_ASSET__GIT_BRANCH_RIGHT_SIDEBAR_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__LIST_CHECKS_RIGHT_SIDEBAR_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__MONITOR_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__PANEL_LEFT_CLOSE_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__PANEL_LEFT_OPEN_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG, "1.75"],
  [productAssets.PRODUCT_ASSET__PLUS_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG, "2.25"],
  [productAssets.PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG, "1.7"],
  [productAssets.PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__SERVER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__SIDEBAR_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG, "2.25"],
  [productAssets.PRODUCT_ASSET__SQUARE_PEN_SIDEBAR_PROJECTS_SVG, "1.75"],
  [productAssets.PRODUCT_ASSET__WORKFLOW_RIGHT_SIDEBAR_HEADER_SVG, "1.5"],
  [productAssets.PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG, "1.7"],
]);

const VISUAL_ASSET_PATTERN = /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i;

export const VISUAL_SOURCE_DIR = "src/ui/icons";
export const TABLER_ICON_DIRECTORY = "node_modules/@tabler/icons/icons/outline";

export const TABLER_ICON_NAMES: Record<string, string> = {
  bot: "robot",
  "case-sensitive": "letter-case",
  "chevrons-down-up": "arrows-minimize",
  "chevrons-up-down": "arrows-vertical",
  "circle-alert": "alert-circle",
  "circle-help": "help-circle",
  "circle-slash": "circle-off",
  ellipsis: "dots",
  "file-archive": "file-zip",
  "file-axis-3d": "file-3d",
  "file-box": "box",
  "file-braces": "braces",
  "file-chart-column": "file-analytics",
  "file-cog": "file-settings",
  "file-image": "photo",
  "file-key": "key",
  "file-sliders": "file-settings",
  "file-terminal": "file-code",
  "file-type": "file-text",
  "file-video": "video",
  "git-branch-plus": "git-branch",
  "git-commit-horizontal": "git-commit",
  hand: "hand-stop",
  "hard-drive": "server",
  "list-checks": "list-check",
  "list-collapse": "layout-list",
  "list-filter": "filter",
  "loader-circle": "loader-2",
  "maximize-2": "arrows-diagonal",
  "message-square-plus": "message-plus",
  house: "home",
  "minimize-2": "arrows-diagonal-minimize-2",
  monitor: "device-desktop",
  "panel-bottom-close": "layout-bottombar-collapse",
  "panel-left-close": "layout-sidebar-left-collapse",
  "panel-left-open": "layout-sidebar-left-expand",
  "panel-right-close": "layout-sidebar-right-collapse",
  "panel-right-open": "layout-sidebar-right-expand",
  "panels-top-left": "layout-dashboard",
  "pin-off": "pinned-off",
  "refresh-cw": "refresh",
  "rotate-ccw": "rotate",
  "rotate-cw": "rotate-clockwise",
  save: "device-floppy",
  "shield-alert": "shield-exclamation",
  sidebar: "layout-sidebar",
  "sliders-horizontal": "adjustments-horizontal",
  "square-pen": "edit",
  "square-split-vertical": "layout-columns",
  "square-terminal": "terminal-2",
  "terminal-square": "terminal-2",
  "text-select": "text-recognition",
  "triangle-alert": "alert-triangle",
  undo: "arrow-back-up",
  "whole-word": "letter-w",
  workflow: "topology-star-3",
  zap: "bolt",
  "memory-stick": "cpu",
  "trash-2": "trash",
};

const MOD_FILE_SOURCES: Record<string, string> = {
  [`mods/${MOD__CORE_ID}/claude-statusline.sh`]: "src/apis/agents/claude-statusline.sh",
};

const productAssetOutputs = new Set<string>(
  Object.entries(productAssets)
    .filter(([name]) => name.startsWith("PRODUCT_ASSET__"))
    .map(([, path]) => path),
);

export function staticAssetSources(root: string): Map<string, string | Buffer> {
  const sourceDir = join(root, VISUAL_SOURCE_DIR);
  const sources = new Map<string, string | Buffer>();
  for (const name of readdirSync(sourceDir)) {
    const output = `${productAssets.PRODUCT_ASSET_PREFIX__ASSETS}${name}`;
    if (productAssetOutputs.has(output)) sources.set(output, join(sourceDir, name));
    else if (output.endsWith(".svg")) sources.set(output, join(sourceDir, name));
    else assert.ok(!VISUAL_ASSET_PATTERN.test(name), `visual asset has no product asset: ${name}`);
  }

  for (const [output, path] of Object.entries(MOD_FILE_SOURCES)) {
    const source = join(root, path);
    assert.ok(statSync(source).isFile(), `mod file source is not a file: ${source}`);
    assert.ok(!sources.has(output), `duplicate asset output: ${output}`);
    sources.set(output, source);
  }
  const tablerDirectory = join(root, TABLER_ICON_DIRECTORY);
  for (const output of productAssetOutputs) {
    if (sources.has(output)) continue;
    if (!output.endsWith(".svg")) continue;
    const localName = output.slice(output.lastIndexOf("/") + 1);
    if (existsSync(join(sourceDir, localName))) continue;
    const base = localName.replace(/\.svg$/, "").replace(/--[^/]+$/, "");
    const candidates = [TABLER_ICON_NAMES[base], base]
      .filter((name): name is string => name !== undefined)
      .map((name) => join(tablerDirectory, `${name}.svg`));
    const source = candidates.find((candidate) => existsSync(candidate));
    assert.ok(source, `Tabler icon source is missing for ${base}: ${candidates.join(", ")}`);
    assert.ok(statSync(source).isFile(), `Tabler icon source is not a file: ${source}`);
    const strokeWidth = LIBRARY_ICON_STROKE_WIDTHS.get(output);
    if (strokeWidth) {
      const original = readFileSync(source, "utf8");
      const customized = original.replace('stroke-width="2"', `stroke-width="${strokeWidth}"`);
      assert.notEqual(customized, original, `Tabler source has no default stroke width: ${source}`);
      sources.set(output, Buffer.from(customized));
    } else sources.set(output, source);
  }
  for (const output of productAssetOutputs)
    assert.ok(sources.has(output), `product asset is not delivered: ${output}`);
  return sources;
}

if (import.meta.main) {
  const sources = staticAssetSources(process.cwd());
  const libraryAssets = [...sources.values()].filter((path) =>
    path.includes("/node_modules/@tabler/icons/"),
  );
  console.log(JSON.stringify({ productAssets: sources.size, libraryAssets: libraryAssets.length }));
}
