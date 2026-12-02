import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadBuildEntries } from "./build-manifests.js";
import { deliverVerified, productStaticAssets } from "./pack-delivery.js";
import { verifyCandidate } from "./verify-output.js";
import { staticAssetSources } from "./static-assets.js";
import { staticConfigFiles } from "./static-config.js";
import { modManifestFiles } from "../../config/mod-manifests.js";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

function runPack(): void {
  const result = spawnSync("pnpm", ["exec", "vp", "pack"], { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, "vp pack failed");
}

export async function deploy(): Promise<void> {
  const typedDir = join(root, ".vite/typed");
  rmSync(typedDir, { recursive: true, force: true });
  runPack();
  const entries = loadBuildEntries(root);
  const installed = await deliverVerified(
    {
      entries,
      assets: productStaticAssets(staticAssetSources(root)),
      generated: new Map([...staticConfigFiles(), ...modManifestFiles()]),
    },
    {
      typedDir,
      candidateDir: join(root, ".vite/delivery-candidate"),
      outputDir: join(root, "dist"),
    },
    verifyCandidate,
  );
  console.log(
    JSON.stringify({ installationFiles: installed.length, compiledOutputs: entries.length }),
  );
}

await deploy();
