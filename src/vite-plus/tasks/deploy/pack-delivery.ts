import assert from "node:assert/strict";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import * as productAssets from "../../../config/definitions/product-assets.js";
import type { BuildEntry } from "./build-manifests.js";

export type DeliveryInputs = {
  entries: readonly BuildEntry[];
  assets: ReadonlyMap<string, string>;
  generated: ReadonlyMap<string, Buffer>;
};

export type DeliveryPaths = { typedDir: string; candidateDir: string; outputDir: string };
export type CandidateVerifier = (
  candidate: string,
  entries: readonly BuildEntry[],
  installFiles: readonly string[],
) => Promise<void>;

export function productStaticAssets(
  sourceAssets: ReadonlyMap<string, string>,
): Map<string, string> {
  const assets = new Map(sourceAssets);
  assets.delete(productAssets.PRODUCT_ASSET__RESOURCES_JSON);
  for (const [name, path] of Object.entries(productAssets))
    if (name.startsWith("PRODUCT_ASSET__") && path !== productAssets.PRODUCT_ASSET__RESOURCES_JSON)
      assert.ok(assets.has(path), `product asset is not delivered: ${path}`);
  return assets;
}

function installInventory({ entries, assets, generated }: DeliveryInputs): string[] {
  const files = [...entries.map(({ output }) => output), ...assets.keys(), ...generated.keys()];
  const seen = new Set<string>();
  for (const file of files) {
    assert.ok(!seen.has(file.toLowerCase()), `delivery output collision: ${file}`);
    seen.add(file.toLowerCase());
  }
  return files.sort();
}

function writeCandidate(
  stagingDir: string,
  { entries, assets, generated }: DeliveryInputs,
  typedDir: string,
): void {
  const place = (output: string, write: (target: string) => void): void => {
    const target = join(stagingDir, output);
    mkdirSync(dirname(target), { recursive: true });
    write(target);
  };
  for (const entry of entries)
    place(entry.output, (target) => {
      copyFileSync(join(typedDir, `${entry.packName}.js`), target);
      chmodSync(target, 0o644);
    });
  for (const [output, source] of assets)
    place(output, (target) => {
      copyFileSync(source, target);
      chmodSync(target, lstatSync(source).mode & 0o777);
    });
  for (const [output, content] of generated)
    place(output, (target) => {
      writeFileSync(target, content);
      chmodSync(target, 0o644);
    });
}

function promoteVerifiedDelivery(candidate: string, target: string): void {
  const backup = `${target}.previous-${process.pid}`;
  rmSync(backup, { recursive: true, force: true });
  const hadTarget = existsSync(target);
  if (hadTarget) renameSync(target, backup);
  try {
    renameSync(candidate, target);
  } catch (error) {
    if (hadTarget && existsSync(backup)) renameSync(backup, target);
    throw error;
  }
  if (hadTarget) rmSync(backup, { recursive: true, force: true });
}

export async function deliverVerified(
  inputs: DeliveryInputs,
  { typedDir, candidateDir, outputDir }: DeliveryPaths,
  verify: CandidateVerifier,
): Promise<string[]> {
  const installFiles = installInventory(inputs);
  const stagingDir = `${candidateDir}.staging`;
  rmSync(stagingDir, { recursive: true, force: true });
  try {
    writeCandidate(stagingDir, inputs, typedDir);
  } catch (error) {
    rmSync(stagingDir, { recursive: true, force: true });
    throw error;
  }
  rmSync(candidateDir, { recursive: true, force: true });
  renameSync(stagingDir, candidateDir);
  try {
    await verify(candidateDir, inputs.entries, installFiles);
  } catch (error) {
    rmSync(candidateDir, { recursive: true, force: true });
    throw error;
  }
  promoteVerifiedDelivery(candidateDir, outputDir);
  return installFiles;
}
