import assert from "node:assert/strict";
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, join, sep } from "node:path";

export function staticAssetSources(root: string): Map<string, string> {
  const sourceDir = join(root, "src/assets");
  const realSourceDir = realpathSync(sourceDir);
  const resourceFile = join(sourceDir, "resources.json");
  const resources: unknown = JSON.parse(readFileSync(resourceFile, "utf8"));
  assert.ok(resources && typeof resources === "object" && !Array.isArray(resources));

  const sources = new Map<string, string>();
  for (const [output, consumers] of Object.entries(resources)) {
    assert.match(output, /^mods\/orca-assets\/[^/]+$/);
    assert.ok(Array.isArray(consumers) && consumers.length > 0, `asset consumers: ${output}`);
    assert.ok(consumers.every((consumer) => typeof consumer === "string"));
    const source = join(sourceDir, basename(output));
    assert.ok(realpathSync(source).startsWith(realSourceDir + sep), `asset source: ${source}`);
    assert.ok(statSync(source).isFile(), `asset source is not a file: ${source}`);
    assert.ok(!sources.has(output), `duplicate asset output: ${output}`);
    sources.set(output, source);
  }

  for (const name of ["LICENSE-LUCIDE", "LUCIDE-ASSETS.txt", "resources.json"]) {
    const source = join(sourceDir, name);
    assert.ok(statSync(source).isFile(), `missing asset metadata: ${source}`);
    sources.set(`mods/orca-assets/${name}`, source);
  }

  const visual = readdirSync(sourceDir).filter((name) =>
    /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i.test(name),
  );
  assert.deepEqual(
    [...sources.keys()]
      .filter((path) => /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i.test(path))
      .map((path) => basename(path))
      .sort(),
    visual.sort(),
    "static asset source coverage",
  );
  return sources;
}
