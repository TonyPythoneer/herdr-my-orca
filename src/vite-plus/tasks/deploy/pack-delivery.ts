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
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APP_DEFAULT,
  assertUniqueAppOutputs,
  deriveAppModuleOutput,
  appConfigFromEnvironment,
  sourceAppModuleOutput,
  type AppConfig,
} from "../../../config/definitions/app.js";
import { loadManifests } from "./orca-ui-manifests";
import { compiledSourceBytes } from "./packed-contract";
import { staticAssetSources } from "./static-assets";
import { staticConfigFiles } from "./static-config.js";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const dist = join(root, ".vite");
const output = join(root, "dist");
const paths = ["layouts", "mods", "themes", "keys.json", "programs.json", "settings.json"];
const excluded =
  /\.test\.[^/]+$|\.(?:golden|snap)\.json$|(?:^|\/)(?:flow-harness|golden)\.(?:js|mjs|cjs)$/;

type ManifestRow = { source: string; packId?: string; mode?: number };
type Exists = (path: string) => boolean;

export function isDeliveredFile(path: string): boolean {
  return !excluded.test(path);
}

export function selectInstallFiles(
  tracked: readonly string[],
  manifestPaths: Iterable<string>,
  exists: Exists,
): string[] {
  const declared = new Set(manifestPaths);
  return [...new Set([...tracked, ...declared])]
    .filter(
      (path) =>
        (!/\.[cm]?js$/.test(path) || declared.has(path)) && exists(path) && isDeliveredFile(path),
    )
    .sort();
}

export function selectTypedOutputs(
  table: ReadonlyMap<string, ManifestRow>,
): Map<string, ManifestRow> {
  return new Map([...table].filter(([, row]) => row.source.endsWith(".ts")));
}

export function deliveryReport({
  installFiles,
  trackedFiles,
  typedByOutput,
  manifestOutputs,
}: {
  installFiles: readonly string[];
  trackedFiles: readonly string[];
  typedByOutput: ReadonlyMap<string, ManifestRow>;
  manifestOutputs: number;
}): Record<string, number> {
  return {
    installationFiles: installFiles.length,
    excludedTestFiles: trackedFiles.filter((path) => !isDeliveredFile(path)).length,
    typedRuntimeCopies: typedByOutput.size,
    compiledSources: new Set([...typedByOutput.values()].map(({ source }) => source)).size,
    bytePreservedFiles: installFiles.length - typedByOutput.size,
    manifestOutputs,
  };
}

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
  appConfig?: AppConfig;
}

type Compile = (source: string, distDir: string, packId?: string) => Buffer;

interface DeliveryContext {
  rootDir: string;
  outputDir: string;
  distDir: string;
  compile: Compile;
  staticSources: ReadonlyMap<string, string>;
  generatedFiles: ReadonlyMap<string, Buffer>;
  appConfig: AppConfig;
}

function writeInstallFiles(
  installFiles: readonly string[],
  typedByOutput: ReadonlyMap<string, ManifestRow>,
  {
    rootDir,
    outputDir,
    distDir,
    compile,
    staticSources,
    generatedFiles,
    appConfig,
  }: DeliveryContext,
): void {
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  for (const path of installFiles) {
    const original = join(rootDir, sourceAppModuleOutput(appConfig, path));
    const source = typedByOutput.get(path);
    const staticSource = staticSources.get(path);
    const generated = generatedFiles.get(path);
    const modePath =
      staticSource ?? (source && !existsSync(original) ? join(rootDir, source.source) : original);
    const mode = generated ? 0o644 : lstatSync(modePath).mode & 0o777;
    if (!generated) {
      const stat = lstatSync(modePath);
      assert.ok(stat.isFile() && !stat.isSymbolicLink(), `not a regular file: ${path}`);
    }
    const target = join(outputDir, path);
    mkdirSync(dirname(target), { recursive: true });
    if (generated) writeFileSync(target, generated);
    else if (source) writeFileSync(target, compile(source.source, distDir, source.packId));
    else copyFileSync(staticSource ?? original, target);
    chmodSync(target, mode);
  }
}

function verifyInstallFiles(
  installFiles: readonly string[],
  typedByOutput: ReadonlyMap<string, ManifestRow>,
  {
    rootDir,
    outputDir,
    distDir,
    compile,
    staticSources,
    generatedFiles,
    appConfig,
  }: DeliveryContext,
): void {
  assert.deepEqual(
    walk(outputDir)
      .map((path) => relative(outputDir, path))
      .sort(),
    [...installFiles].sort(),
    "installation path inventory",
  );
  for (const path of installFiles) {
    const original = join(rootDir, sourceAppModuleOutput(appConfig, path));
    const target = join(outputDir, path);
    const source = typedByOutput.get(path);
    const staticSource = staticSources.get(path);
    const generated = generatedFiles.get(path);
    const modePath =
      staticSource ?? (source && !existsSync(original) ? join(rootDir, source.source) : original);
    assert.equal(
      lstatSync(target).mode & 0o777,
      generated ? 0o644 : lstatSync(modePath).mode & 0o777,
      `mode: ${path}`,
    );
    assert.deepEqual(
      readFileSync(target),
      generated ??
        (source
          ? compile(source.source, distDir, source.packId)
          : readFileSync(staticSource ?? original)),
      `bytes: ${path}`,
    );
    if (path.startsWith("mods/") && /\.[cm]?js$/.test(path))
      command(process.execPath, ["--check", target]);
  }
}

export function writeAndVerifyDelivery(
  installFiles: readonly string[],
  typedByOutput: ReadonlyMap<string, ManifestRow>,
  options: DeliveryWriteOptions = {},
): void {
  const context: DeliveryContext = {
    rootDir: options.rootDir ?? root,
    outputDir: options.outputDir ?? output,
    distDir: options.distDir ?? dist,
    compile: options.compile ?? compiledSourceBytes,
    staticSources: options.staticSources ?? new Map(),
    generatedFiles: options.generatedFiles ?? new Map(),
    appConfig: options.appConfig ?? appConfigFromEnvironment(process.env),
  };
  writeInstallFiles(installFiles, typedByOutput, context);
  verifyInstallFiles(installFiles, typedByOutput, context);
  assert.ok(
    existsSync(
      join(
        context.outputDir,
        deriveAppModuleOutput(context.appConfig, "mods/orca-agent-settings/mod.json"),
      ),
    ),
  );
}

function assertDeliveryInventory({
  installFiles,
  tracked,
  outputs,
  typedByOutput,
  assets,
}: {
  installFiles: readonly string[];
  tracked: readonly string[];
  outputs: ReadonlyMap<string, ManifestRow>;
  typedByOutput: ReadonlyMap<string, ManifestRow>;
  assets: ReadonlyMap<string, string>;
}): void {
  for (const assetOutput of assets.keys())
    assert.ok(
      installFiles.includes(assetOutput),
      `missing static asset delivery target: ${assetOutput}`,
    );
  assert.ok(tracked.length > 0 && outputs.size > 0);
  for (const name of typedByOutput.keys())
    assert.ok(installFiles.includes(name), `missing delivery target: ${name}`);
  assert.ok(
    installFiles.every(
      (path) => !/\.test\.[^/]+$/.test(path) && !/\.(?:golden|snap)\.json$/.test(path),
    ),
    "test code and snapshots cannot be delivered",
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
): { assets: Map<string, string>; configuration: ReturnType<typeof staticConfigFiles> } {
  const outputs = [...manifestOutputs];
  const assets = productStaticAssets(appConfig, staticAssetSources(root));
  assertUniqueAppOutputs([...outputs, ...assets.keys()]);
  const configuration = staticConfigFiles(appConfig, [...outputs, ...assets.keys()]);
  for (const [path, source] of configuration.sources) assets.set(path, join(root, source));
  return { assets, configuration };
}

async function main(): Promise<void> {
  const appConfig = appConfigFromEnvironment(process.env);
  console.log(command(join(root, "node_modules", ".bin", "vp"), ["pack"]));
  if (appConfig.app_prefix === APP_DEFAULT.app_prefix)
    console.log(
      command(join(root, "node_modules", ".bin", "vpx"), [
        "src/vite-plus/tasks/deploy/build-orca-ui.ts",
        "--check",
        "--out",
        ".",
      ]),
    );
  const manifest = loadManifests({ root, appConfig, includePackGraph: true });
  const typedByOutput = selectTypedOutputs(manifest.table);
  const { assets, configuration } = configDeliveryInputs(appConfig, manifest.table.keys());
  assert.ok(typedByOutput.size, "missing typed manifest rows");
  const tracked = command("git", ["ls-files", "-z", "--", ...paths])
    .split("\0")
    .filter(Boolean);
  const installFiles = selectInstallFiles(
    tracked
      .filter((path) => path !== "mods/orca-assets/resources.json")
      .filter((path) => !configuration.inputs.has(path))
      .map((path) => deriveAppModuleOutput(appConfig, path)),
    [...manifest.table.keys(), ...configuration.files.keys(), ...configuration.sources.keys()],
    (path) =>
      typedByOutput.has(path) ||
      configuration.files.has(path) ||
      configuration.sources.has(path) ||
      assets.has(path) ||
      existsSync(join(root, sourceAppModuleOutput(appConfig, path))),
  );
  assertDeliveryInventory({
    installFiles,
    tracked,
    outputs: manifest.table,
    typedByOutput,
    assets,
  });

  writeAndVerifyDelivery(installFiles, typedByOutput, {
    staticSources: assets,
    generatedFiles: configuration.files,
    appConfig,
  });
  console.log(
    JSON.stringify(
      deliveryReport({
        installFiles,
        trackedFiles: tracked,
        typedByOutput,
        manifestOutputs: manifest.table.size,
      }),
    ),
  );
}

if (isDirectEntry(process.argv[1], fileURLToPath(import.meta.url))) await main();
