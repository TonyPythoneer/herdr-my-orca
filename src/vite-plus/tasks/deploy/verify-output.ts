import assert from "node:assert/strict";
import { existsSync, realpathSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { register } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  APP_DEFAULT,
  deriveAppModuleName,
  appConfigFromEnvironment,
  type AppConfig,
} from "../../../config/definitions/app.js";
import { loadManifests } from "./build-manifests.js";

const root = new URL("../../../../", import.meta.url);
const dist = new URL("../../../../.vite/", import.meta.url);

type ManifestSource = { source: string; outputs: string[]; packId?: string };
type BuildEntry = { id: string; source: string; output: string };
type ExportMap = Record<string, unknown>;
type ViewportModule = ExportMap & {
  scrolls: (count: number) => number;
  viewportHeight: (count: number, height: number, gap?: number) => number;
};
type PiHost = { registerProvider: (name: string, config: unknown) => void };

const PI_ENV = {
  HERDR_PI_BASE_URL: "https://models.example/v1",
  HERDR_PI_MODELS: '["herdr/model-a"]',
  HERDR_PI_MODEL_INFO: '{"herdr/model-a":{"contextWindow":32768,"maxTokens":8192}}',
  HERDR_PROVIDER_API_KEY: "test-key",
};

const PI_CONTRACT = [
  [
    "herdr",
    {
      baseUrl: "https://models.example/v1",
      api: "openai-completions",
      apiKey: "test-key",
      models: [
        {
          id: "herdr/model-a",
          name: "herdr/model-a",
          reasoning: false,
          input: ["text"],
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          contextWindow: 32768,
          maxTokens: 8192,
        },
      ],
    },
  ],
];

export function typedManifestRows(files: readonly ManifestSource[]): ManifestSource[] {
  return files.filter(({ source }) => source.endsWith(".ts"));
}

export function isDirectEntry(entry: string | undefined, modulePath: string): boolean {
  return Boolean(
    entry &&
    existsSync(resolve(entry)) &&
    realpathSync(resolve(entry)) === realpathSync(modulePath),
  );
}

export function compareExports(other: ExportMap, original: ExportMap, label: string): void {
  assert.deepEqual(Object.keys(other).sort(), Object.keys(original).sort(), label);
  for (const key of Object.keys(original))
    compareValue(other[key], original[key], `${label}: ${key}`);
}

export function compareValue(actual: unknown, expected: unknown, label: string): void {
  if (typeof expected === "function") {
    assert.equal(typeof actual, "function", label);
    assert.equal((actual as { name: string }).name, expected.name, label);
  } else if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), label);
    assert.equal(actual.length, expected.length, label);
    expected.forEach((value, index) => compareValue(actual[index], value, `${label}[${index}]`));
  } else if (expected !== null && typeof expected === "object") {
    assert.ok(actual !== null && typeof actual === "object" && !Array.isArray(actual), label);
    const actualRecord = actual as ExportMap;
    assert.deepEqual(Object.keys(actualRecord).sort(), Object.keys(expected).sort(), label);
    for (const key of Object.keys(expected))
      compareValue(actualRecord[key], (expected as ExportMap)[key], `${label}.${key}`);
  } else {
    assert.deepEqual(actual, expected, label);
  }
}

export function compareViewport(
  other: ViewportModule,
  original: ViewportModule,
  label: string,
): void {
  compareExports(other, original, label);
  for (const key of ["LIST_ITEM", "FULLY_VISIBLE_ITEM_COUNT", "VISIBLE_ITEM_COUNT"])
    assert.deepEqual(other[key], original[key], label);
  for (const count of [-1, 0, 1, 4, 5, 6, 100]) {
    assert.equal(other.scrolls(count), original.scrolls(count), label);
    for (const height of [0, 1, 30, 31.5]) {
      assert.equal(
        other.viewportHeight(count, height),
        original.viewportHeight(count, height),
        label,
      );
      for (const gap of [0, 2, 5])
        assert.equal(
          other.viewportHeight(count, height, gap),
          original.viewportHeight(count, height, gap),
          label,
        );
    }
  }
}

export function assertPlaceholderImports(code: string): void {
  assert.match(
    code,
    /from ["']\.\/components\/right-sidebar\/right-sidebar-motion\.js["']/,
    "placeholder import must resolve to its mod-local helper",
  );
  assert.doesNotMatch(
    code,
    /from ["']\.\.\//,
    "placeholder output must keep relative imports inside its mod",
  );
}

export function assertStatusPortsImports(code: string): void {
  for (const helper of ["services/ports/scan", "services/desktop/clip", "primitives/icon-button"]) {
    assert.match(
      code,
      new RegExp(`from ["']\\./${helper}\\.js["']`),
      `status ports must import its mod-local ${helper}.js`,
    );
  }
  assert.doesNotMatch(
    code,
    /from ["']\.\.\//,
    "status ports output must keep relative imports inside its mod",
  );
}

function compareProductExports(
  candidate: ExportMap,
  original: ExportMap,
  label: string,
  source: string,
  appConfig: AppConfig,
): void {
  if (source === "src/primitives/list-viewport.ts")
    compareViewport(candidate as ViewportModule, original as ViewportModule, label);
  else if (appConfig.app_prefix === APP_DEFAULT.app_prefix)
    compareExports(candidate, original, label);
  else assert.deepEqual(Object.keys(candidate).sort(), Object.keys(original).sort(), label);
}

export function runPiProviderContract(provider: (host: PiHost) => void): unknown[][] {
  const previous = Object.fromEntries(Object.keys(PI_ENV).map((key) => [key, process.env[key]]));
  Object.assign(process.env, PI_ENV);
  const providers: unknown[][] = [];
  try {
    provider({ registerProvider: (...args) => providers.push(args) });
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  assert.deepEqual(providers, PI_CONTRACT, "Pi provider output contract");
  return providers;
}

export function buildArtifact(entry: BuildEntry, delivery: boolean): URL {
  return delivery
    ? new URL(`../dist/${entry.output}`, dist)
    : new URL(`typed/${entry.id}.js`, dist);
}

async function stageBuildEntries(
  entries: readonly BuildEntry[],
  sharedRows: readonly ManifestSource[],
  appConfig: AppConfig,
): Promise<{ root: string; artifacts: Map<string, URL> }> {
  const typed = fileURLToPath(new URL("typed/", dist));
  const stageRoot = await mkdtemp(join(typed, ".mod-local-"));
  const artifacts = new Map<string, URL>();
  const stage = async (artifact: URL, output: string): Promise<void> => {
    const path = join(stageRoot, output);
    await mkdir(dirname(path), { recursive: true });
    await copyFile(fileURLToPath(artifact), path);
  };
  try {
    for (const entry of entries) {
      const artifact = buildArtifact(entry, false);
      await stage(artifact, entry.output);
      artifacts.set(artifact.href, pathToFileURL(join(stageRoot, entry.output)));
    }
    for (const row of typedManifestRows(sharedRows)) {
      const artifact = new URL(`typed/${row.packId ?? basename(row.source, ".ts")}.js`, dist);
      for (const output of row.outputs) {
        await stage(artifact, output);
        artifacts.set(new URL(output, root).href, pathToFileURL(join(stageRoot, output)));
      }
    }
  } catch (error) {
    await rm(stageRoot, { recursive: true, force: true });
    throw error;
  }
  return { root: stageRoot, artifacts };
}

export async function verifyManifestOutputs(
  rows: readonly ManifestSource[],
  delivery: boolean,
  load: (url: URL) => Promise<ExportMap>,
  artifacts?: ReadonlyMap<string, URL>,
  options: { appConfig?: AppConfig; candidate?: string } = {},
): Promise<void> {
  const context = {
    delivery,
    load,
    artifacts,
    appConfig: options.appConfig ?? APP_DEFAULT,
    candidate: options.candidate ?? fileURLToPath(new URL("../dist/", dist)),
  };
  for (const row of rows) await verifyManifestRow(row, context);
}

async function verifyManifestRow(
  row: ManifestSource,
  {
    delivery,
    load,
    artifacts,
    appConfig,
    candidate: candidateDir,
  }: {
    delivery: boolean;
    load: (url: URL) => Promise<ExportMap>;
    artifacts?: ReadonlyMap<string, URL>;
    appConfig: AppConfig;
    candidate: string;
  },
): Promise<void> {
  const candidateUrl = new URL(`typed/${row.packId ?? basename(row.source, ".ts")}.js`, dist);
  const candidate = await load(candidateUrl);
  for (const [index, path] of row.outputs.entries()) {
    const outputUrl = artifacts?.get(new URL(path, root).href) ?? new URL(path, root);
    const copy = await load(outputUrl);
    compareProductExports(
      copy,
      candidate,
      index === 0 ? "Vite+ generated JS" : path,
      row.source,
      appConfig,
    );
    if (delivery) {
      const packed = await load(pathToFileURL(join(candidateDir, path)));
      compareProductExports(packed, candidate, `packed ${path}`, row.source, appConfig);
    }
  }
}

export async function verifyBuildEntries(
  entries: readonly BuildEntry[],
  delivery: boolean,
  load: (url: URL) => Promise<ExportMap>,
  artifacts?: ReadonlyMap<string, URL>,
  candidate = fileURLToPath(new URL("../dist/", dist)),
): Promise<void> {
  for (const entry of entries) {
    const typed = await load(buildArtifact(entry, false));
    const managed = artifacts?.get(buildArtifact(entry, false).href) ?? new URL(entry.output, root);
    compareExports(await load(managed), typed, `build entry ${entry.id} exports`);
    if (delivery)
      compareExports(
        await load(pathToFileURL(join(candidate, entry.output))),
        typed,
        `packed build entry ${entry.id} exports`,
      );
  }
}

async function verifySpecialEntries(
  entries: readonly BuildEntry[],
  {
    delivery,
    appConfig,
    load,
    artifacts,
    candidate,
  }: {
    delivery: boolean;
    appConfig: AppConfig;
    load: (url: URL) => Promise<ExportMap>;
    artifacts?: ReadonlyMap<string, URL>;
    candidate: string;
  },
): Promise<void> {
  const artifactFor = (entry: BuildEntry): URL => {
    if (delivery) return pathToFileURL(join(candidate, entry.output));
    return artifacts?.get(buildArtifact(entry, false).href) ?? buildArtifact(entry, false);
  };
  const piEntry = entries.find(
    ({ id }) => id === deriveAppModuleName(appConfig, "orca-agent-launch-options-pi-provider"),
  );
  assert.ok(piEntry, "missing Pi provider build entry");
  const piProvider = (await import(`${artifactFor(piEntry).href}?verified=${Date.now()}`))
    .default as (host: PiHost) => void;
  runPiProviderContract(piProvider);

  const placeholders = entries.find(
    ({ id }) => id === deriveAppModuleName(appConfig, "orca-right-sidebar-placeholders-main"),
  );
  assert.ok(placeholders, "missing placeholder mod build entry");
  assertPlaceholderImports(await readFile(artifactFor(placeholders), "utf8"));

  const ports = entries.find(
    ({ id }) => id === deriveAppModuleName(appConfig, "orca-status-ports-main"),
  );
  assert.ok(ports, "missing status ports build entry");
  const portsArtifact = artifactFor(ports);
  assertStatusPortsImports(await readFile(portsArtifact, "utf8"));
  await load(portsArtifact);
}

function loadVerificationInventory(appConfig: AppConfig): {
  rows: ManifestSource[];
  buildEntries: BuildEntry[];
} {
  const loaded = loadManifests({ appConfig, includePackGraph: true });
  const rows = [...loaded.table].map(([output, row]) => ({
    source: row.source,
    outputs: [output],
    packId: row.packId,
  }));
  assert.ok(rows.length, "typed sources must be managed");
  return { rows, buildEntries: loaded.entries.entries };
}

async function main(): Promise<void> {
  const candidateIndex = process.argv.indexOf("--candidate");
  const candidate =
    candidateIndex >= 0 && process.argv[candidateIndex + 1]
      ? resolve(process.argv[candidateIndex + 1])
      : fileURLToPath(new URL("../dist/", dist));
  const delivery = candidateIndex >= 0 || process.argv.includes("--delivery");
  const appConfig = appConfigFromEnvironment(process.env);
  const { rows, buildEntries } = loadVerificationInventory(appConfig);
  const staged = await stageBuildEntries(buildEntries, rows, appConfig);
  try {
    register(new URL("../../../test/support/gpui-stub-loader.mjs", import.meta.url));
    const load = (url: URL): Promise<ExportMap> => import(url.href);
    await verifyManifestOutputs(rows, delivery, load, staged.artifacts, { appConfig, candidate });
    await verifyBuildEntries(buildEntries, delivery, load, staged.artifacts, candidate);
    await verifySpecialEntries(buildEntries, {
      delivery,
      appConfig,
      load,
      artifacts: staged.artifacts,
      candidate,
    });
    console.log(
      "Export shapes and configured runtime checks passed for typed sources, manifest outputs, and build entries.",
    );
  } finally {
    await rm(staged.root, { recursive: true, force: true });
  }
}

if (isDirectEntry(process.argv[1], fileURLToPath(import.meta.url))) await main();
