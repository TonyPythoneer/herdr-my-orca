import assert from "node:assert/strict";
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, join, sep } from "node:path";
import {
  MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID,
  MOD__ORCA_BOTTOM_STATUS_BAR_ID,
} from "../../../config/definitions/mod-ids.js";
import * as productAssets from "../../../config/definitions/product-assets.js";

const productAssetPaths = new Map(Object.entries(productAssets));

function productAssetPath(file: string): string {
  const name = `PRODUCT_ASSET__${file.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
  const path = productAssetPaths.get(name);
  assert.ok(path, `static asset has no product asset: ${file}`);
  return path;
}

const MOD_FILE_SOURCES: Record<string, string> = {
  [`mods/${MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID}/gateway_auth.py`]:
    "src/services/agent-launch/gateway_auth.py",
  [`mods/${MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID}/gateway_logger.py`]:
    "src/services/agent-launch/gateway_logger.py",
  [`mods/${MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID}/litellm_gateway.py`]:
    "src/services/agent-launch/litellm_gateway.py",
  [`mods/${MOD__ORCA_BOTTOM_STATUS_BAR_ID}/claude-statusline.sh`]:
    "src/services/usage/claude-statusline.sh",
};

export function staticAssetSources(root: string): Map<string, string> {
  const sourceDir = join(root, "src/assets");
  const realSourceDir = realpathSync(sourceDir);
  const resourceFile = join(sourceDir, "resources.json");
  const resources: unknown = JSON.parse(readFileSync(resourceFile, "utf8"));
  assert.ok(resources && typeof resources === "object" && !Array.isArray(resources));

  const sources = new Map<string, string>();
  for (const [resourceKey, consumers] of Object.entries(resources)) {
    assert.match(resourceKey, /^mods\/[^/]+-assets\/[^/]+$/);
    assert.ok(Array.isArray(consumers) && consumers.length > 0, `asset consumers: ${resourceKey}`);
    assert.ok(consumers.every((consumer) => typeof consumer === "string"));
    const source = join(sourceDir, basename(resourceKey));
    assert.ok(realpathSync(source).startsWith(realSourceDir + sep), `asset source: ${source}`);
    assert.ok(statSync(source).isFile(), `asset source is not a file: ${source}`);
    const output = productAssetPath(basename(resourceKey));
    assert.ok(!sources.has(output), `duplicate asset output: ${output}`);
    sources.set(output, source);
  }

  for (const name of ["LICENSE-LUCIDE", "LUCIDE-ASSETS.txt", "resources.json"]) {
    const source = join(sourceDir, name);
    assert.ok(statSync(source).isFile(), `missing asset metadata: ${source}`);
    sources.set(productAssetPath(name), source);
  }

  for (const [output, path] of Object.entries(MOD_FILE_SOURCES)) {
    const source = join(root, path);
    assert.ok(statSync(source).isFile(), `mod file source is not a file: ${source}`);
    assert.ok(!sources.has(output), `duplicate asset output: ${output}`);
    sources.set(output, source);
  }

  const visual = readdirSync(sourceDir).filter((name) =>
    /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i.test(name),
  );
  assert.deepEqual(
    [...sources.values()]
      .filter((path) => /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i.test(path))
      .map((path) => basename(path))
      .sort(),
    visual.sort(),
    "static asset source coverage",
  );
  return sources;
}
