import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  MOD__AGENT_LAUNCH_OPTIONS_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
} from "../../../config/definitions/mod-ids.js";
import * as productAssets from "../../../config/definitions/product-assets.js";

const VISUAL_ASSET_PATTERN = /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i;

const MOD_FILE_SOURCES: Record<string, string> = {
  [`mods/${MOD__AGENT_LAUNCH_OPTIONS_ID}/gateway_auth.py`]:
    "src/services/agent-launch/gateway_auth.py",
  [`mods/${MOD__AGENT_LAUNCH_OPTIONS_ID}/gateway_logger.py`]:
    "src/services/agent-launch/gateway_logger.py",
  [`mods/${MOD__AGENT_LAUNCH_OPTIONS_ID}/litellm_gateway.py`]:
    "src/services/agent-launch/litellm_gateway.py",
  [`mods/${MOD__BOTTOM_STATUS_BAR_ID}/claude-statusline.sh`]:
    "src/services/usage/claude-statusline.sh",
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
  for (const output of productAssetOutputs)
    assert.ok(sources.has(output), `product asset is not delivered: ${output}`);
  return sources;
}
