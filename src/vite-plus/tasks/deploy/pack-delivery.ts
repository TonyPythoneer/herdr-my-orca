import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertUniqueAppOutputs,
  deriveAppModuleOutput,
  appConfigFromEnvironment,
  type AppConfig,
} from "../../../config/definitions/app.js";
import { loadManifests } from "./build-manifests.js";
import { compiledSourceBytes } from "./packed-contract";
import { staticAssetSources } from "./static-assets";
import { staticConfigFiles } from "./static-config.js";
import { modManifestFiles } from "../../config/mod-manifests.js";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const dist = join(root, ".vite");
const output = join(root, "dist");
type ManifestRow = { source: string; packId?: string; mode?: number };

export function selectTypedOutputs(
  table: ReadonlyMap<string, ManifestRow>,
): Map<string, ManifestRow> {
  return new Map(
    [...table].filter(
      ([path, row]) =>
        row.source.startsWith("src/") &&
        row.source.endsWith(".ts") &&
        !row.source.split("/").includes("test") &&
        isHostPath(path),
    ),
  );
}

export const exactInstallFiles = (paths: Iterable<string>): string[] => [...new Set(paths)].sort();

export function isDirectEntry(entry: string | undefined, modulePath: string): boolean {
  return Boolean(
    entry &&
    existsSync(resolve(entry)) &&
    realpathSync(resolve(entry)) === realpathSync(modulePath),
  );
}

export function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const path = join(dir, item.name);
    return item.isDirectory() ? walk(path) : [path];
  });
}

export function command(bin: string, args: string[], cwd = root): string {
  const result = spawnSync(bin, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${bin} ${args.join(" ")}\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
}

export interface DeliveryWriteOptions {
  rootDir?: string;
  outputDir?: string;
  distDir?: string;
  compile?: (source: string, distDir: string, packId?: string) => Buffer;
  staticSources?: ReadonlyMap<string, string>;
  generatedFiles?: ReadonlyMap<string, Buffer>;
}

type Compile = (source: string, distDir: string, packId?: string) => Buffer;

interface DeliveryContext {
  outputDir: string;
  distDir: string;
  compile: Compile;
  staticSources: ReadonlyMap<string, string>;
  generatedFiles: ReadonlyMap<string, Buffer>;
}

function writeInstallFiles(
  installFiles: readonly string[],
  typedByOutput: ReadonlyMap<string, ManifestRow>,
  { outputDir, distDir, compile, staticSources, generatedFiles }: DeliveryContext,
): void {
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  for (const path of installFiles) {
    const source = typedByOutput.get(path);
    const staticSource = staticSources.get(path);
    const generated = generatedFiles.get(path);
    const mode =
      staticSource && !generated && !source ? lstatSync(staticSource).mode & 0o777 : 0o644;
    if (staticSource && !generated && !source) {
      const stat = lstatSync(staticSource);
      assert.ok(stat.isFile() && !stat.isSymbolicLink(), `not a regular file: ${path}`);
    }
    const target = join(outputDir, path);
    mkdirSync(dirname(target), { recursive: true });
    if (generated) writeFileSync(target, generated);
    else if (source) writeFileSync(target, compile(source.source, distDir, source.packId));
    else if (staticSource) copyFileSync(staticSource, target);
    else assert.fail(`no source for host output: ${path}`);
    chmodSync(target, mode);
  }
}

function verifyInstallFiles(
  installFiles: readonly string[],
  typedByOutput: ReadonlyMap<string, ManifestRow>,
  { outputDir, distDir, compile, staticSources, generatedFiles }: DeliveryContext,
): void {
  assert.deepEqual(
    walk(outputDir)
      .map((path) => relative(outputDir, path))
      .sort(),
    [...installFiles].sort(),
    "installation path inventory",
  );
  for (const path of installFiles) {
    const target = join(outputDir, path);
    const source = typedByOutput.get(path);
    const staticSource = staticSources.get(path);
    const generated = generatedFiles.get(path);
    assert.equal(
      lstatSync(target).mode & 0o777,
      staticSource && !generated && !source ? lstatSync(staticSource).mode & 0o777 : 0o644,
      `mode: ${path}`,
    );
    let expected: Buffer;
    if (generated) expected = generated;
    else if (source) expected = compile(source.source, distDir, source.packId);
    else if (staticSource) expected = readFileSync(staticSource);
    else assert.fail(`no source for host output: ${path}`);
    assert.deepEqual(readFileSync(target), expected, `bytes: ${path}`);
    if (path.startsWith("mods/") && /\.[cm]?js$/.test(path))
      command(process.execPath, ["--check", target]);
  }
}

export function writeAndVerifyDelivery(
  installFiles: readonly string[],
  typedByOutput: ReadonlyMap<string, ManifestRow>,
  options: DeliveryWriteOptions = {},
): void {
  const outputDir = options.outputDir ?? join(options.rootDir ?? root, ".vite/delivery-candidate");
  const stagingDir = `${outputDir}.staging`;
  const context: DeliveryContext = {
    outputDir: stagingDir,
    distDir: options.distDir ?? dist,
    compile: options.compile ?? compiledSourceBytes,
    staticSources: options.staticSources ?? new Map(),
    generatedFiles: options.generatedFiles ?? new Map(),
  };
  assert.notEqual(
    resolve(outputDir),
    resolve(options.rootDir ?? root, "dist"),
    "delivery candidates must be staged outside dist",
  );
  rmSync(stagingDir, { recursive: true, force: true });
  try {
    writeInstallFiles(installFiles, typedByOutput, context);
    verifyInstallFiles(installFiles, typedByOutput, context);
    assert.ok(
      installFiles.some((path) => path.endsWith("/mod.json")),
      "missing mod metadata",
    );
  } catch (error) {
    rmSync(stagingDir, { recursive: true, force: true });
    throw error;
  }
  rmSync(outputDir, { recursive: true, force: true });
  renameSync(stagingDir, outputDir);
}

export function promoteVerifiedDelivery(
  candidate: string,
  target: string,
  verify: (candidate: string) => void,
): void {
  const candidatePath = resolve(candidate);
  const targetPath = resolve(target);
  assert.notEqual(candidatePath, targetPath, "candidate and dist must be separate directories");
  assert.ok(existsSync(candidatePath), `missing delivery candidate: ${candidatePath}`);
  verify(candidatePath);

  const backup = `${targetPath}.previous-${process.pid}`;
  rmSync(backup, { recursive: true, force: true });
  const hadTarget = existsSync(targetPath);
  if (hadTarget) renameSync(targetPath, backup);
  try {
    renameSync(candidatePath, targetPath);
  } catch (error) {
    if (hadTarget && existsSync(backup)) renameSync(backup, targetPath);
    throw error;
  }
  if (hadTarget) rmSync(backup, { recursive: true, force: true });
}

function assertDeliveryInventory({
  installFiles,
  outputs,
  typedByOutput,
  assets,
  generated,
}: {
  installFiles: readonly string[];
  outputs: ReadonlyMap<string, ManifestRow>;
  typedByOutput: ReadonlyMap<string, ManifestRow>;
  assets: ReadonlyMap<string, string>;
  generated: ReadonlyMap<string, Buffer>;
}): void {
  for (const assetOutput of assets.keys())
    assert.ok(
      installFiles.includes(assetOutput),
      `missing static asset delivery target: ${assetOutput}`,
    );
  assert.ok(outputs.size > 0);
  for (const name of typedByOutput.keys())
    assert.ok(installFiles.includes(name), `missing delivery target: ${name}`);
  const invalid = installFiles.filter((path) => !isHostPath(path));
  assert.deepEqual(invalid, [], `non-host delivery paths: ${invalid.join(", ")}`);
  for (const path of generated.keys())
    assert.ok(installFiles.includes(path), `missing generated delivery target: ${path}`);
}

export function isHostPath(path: string): boolean {
  return (
    !isExcludedDeliveryPath(path) &&
    (/^mods\/[^/]+\/(?:[^/]+\/)*[^/]+\.(?:js|svg|png|jpe?g|webp|gif|ico|avif|json|txt)$/i.test(
      path,
    ) ||
      /^layouts\/[^/]+\.(?:json|svg)$/.test(path) ||
      /^themes\/[^/]+\.json$/.test(path) ||
      path === "mods/orca-assets/LICENSE-LUCIDE" ||
      /^(?:keys|programs|settings)\.json$/.test(path))
  );
}

function isExcludedDeliveryPath(path: string): boolean {
  return /\.test\.[^/]+$|\.(?:golden|snap)\.json$|(?:^|\/)(?:flow-harness|golden|report|reports)\.[^/]+$/.test(
    path,
  );
}

function productStaticAssets(
  appConfig: AppConfig,
  sourceAssets: ReadonlyMap<string, string>,
): Map<string, string> {
  const assets = new Map(
    [...sourceAssets].map(([path, source]) => [deriveAppModuleOutput(appConfig, path), source]),
  );
  assets.delete(deriveAppModuleOutput(appConfig, "mods/orca-assets/resources.json"));
  return assets;
}

function configDeliveryInputs(
  appConfig: AppConfig,
  manifestOutputs: Iterable<string>,
): {
  assets: Map<string, string>;
  generated: Map<string, Buffer>;
  configuration: ReturnType<typeof staticConfigFiles>;
} {
  const outputs = [...manifestOutputs];
  const assets = productStaticAssets(appConfig, staticAssetSources(root));
  assertUniqueAppOutputs([...outputs, ...assets.keys()]);
  const configuration = staticConfigFiles(appConfig, [...outputs, ...assets.keys()]);
  const generated = new Map([...configuration.files, ...modManifestFiles(appConfig)]);
  assertUniqueAppOutputs([...outputs, ...assets.keys(), ...generated.keys()]);
  return { assets, generated, configuration };
}

async function main(): Promise<void> {
  const appConfig = appConfigFromEnvironment(process.env);
  if (!process.argv.includes("--packed"))
    console.log(command(join(root, "node_modules", ".bin", "vp"), ["pack"]));
  const manifest = loadManifests({ root, appConfig, includePackGraph: true });
  const typedByOutput = selectTypedOutputs(manifest.table);
  const { assets, generated } = configDeliveryInputs(appConfig, manifest.table.keys());
  assert.ok(typedByOutput.size, "missing typed manifest rows");
  const installFiles = exactInstallFiles([
    ...manifest.table.keys(),
    ...assets.keys(),
    ...generated.keys(),
  ]);
  assertDeliveryInventory({
    installFiles,
    outputs: manifest.table,
    typedByOutput,
    assets,
    generated,
  });

  const candidate = join(root, ".vite/delivery-candidate");
  writeAndVerifyDelivery(installFiles, typedByOutput, {
    outputDir: candidate,
    staticSources: assets,
    generatedFiles: generated,
  });
  command(join(root, "node_modules", ".bin", "vpx"), [
    "src/vite-plus/tasks/deploy/verify-output.ts",
    "--candidate",
    candidate,
  ]);
  promoteVerifiedDelivery(candidate, output, (path) => {
    assert.deepEqual(
      walk(path)
        .map((file) => relative(path, file).split(sep).join("/"))
        .sort(),
      installFiles,
      "candidate host inventory",
    );
  });
  console.log(
    JSON.stringify({ installationFiles: installFiles.length, compiledOutputs: typedByOutput.size }),
  );
}

if (isDirectEntry(process.argv[1], fileURLToPath(import.meta.url))) await main();
