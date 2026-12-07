import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { MOD__CORE_ID } from "@/config/definitions/mod-ids";
import * as productAssets from "@/config/definitions/product-assets";

const VISUAL_ASSET_PATTERN = /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i;

const MOD_FILE_SOURCES: Record<string, string> = {
  [`mods/${MOD__CORE_ID}/claude-statusline.sh`]: "src/apis/agents/claude-statusline.sh",
};

const productAssetOutputs = new Set<string>(
  Object.entries(productAssets)
    .filter(([name]) => name.startsWith("PRODUCT_ASSET__"))
    .map(([, path]) => path),
);

export function staticAssetSources(root: string): Map<string, string> {
  const sourceDir = join(root, "src/assets");
  const sources = new Map<string, string>();
  for (const name of readdirSync(sourceDir)) {
    const output = `${productAssets.PRODUCT_ASSET_PREFIX__ASSETS}${name}`;
    if (productAssetOutputs.has(output)) sources.set(output, join(sourceDir, name));
    else assert.ok(!VISUAL_ASSET_PATTERN.test(name), `visual asset has no product asset: ${name}`);
  }

  for (const [output, path] of Object.entries(MOD_FILE_SOURCES)) {
    const source = join(root, path);
    assert.ok(statSync(source).isFile(), `mod file source is not a file: ${source}`);
    assert.ok(!sources.has(output), `duplicate asset output: ${output}`);
    sources.set(output, source);
  }
  const lucideDirectory = join(root, "node_modules/lucide-static/icons");
  const lucideIcons = new Set(readdirSync(lucideDirectory));
  for (const output of productAssetOutputs) {
    if (sources.has(output)) continue;
    const icon = output.slice(output.lastIndexOf("/") + 1).replace(/--[^/]+(?=\.svg$)/, "");
    if (!lucideIcons.has(icon)) continue;
    const source = join(lucideDirectory, icon);
    assert.ok(statSync(source).isFile(), `Lucide icon source is not a file: ${source}`);
    sources.set(output, source);
  }
  for (const output of productAssetOutputs)
    assert.ok(sources.has(output), `product asset is not delivered: ${output}`);
  return sources;
}

if (import.meta.main) {
  const sources = staticAssetSources(process.cwd());
  const libraryAssets = [...sources.values()].filter((path) =>
    path.includes("/node_modules/lucide-static/"),
  );
  console.log(JSON.stringify({ productAssets: sources.size, libraryAssets: libraryAssets.length }));
}
