import assert from "node:assert/strict";
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertUniqueAppOutputs,
  deriveAppModuleName,
  deriveAppModuleOutput,
  appConfigFromEnvironment,
  type AppConfig,
} from "../../../config/definitions/app.js";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../");
const BUILD_ENTRIES = "src/build-entries.json";
const MODULE_OUTPUTS = ".vite/product/module-outputs.json";

type BuildEntry = { id: string; source: string; output: string };
type NativeOutput = { source: string; output: string; packId: string };
type ManifestRow = {
  kind: "entry" | "native dependency";
  id: string;
  source: string;
  mode: number;
  consumers: string[];
  tests: string[];
  layoutSlots: Record<string, string[]>;
  packId: string;
};
type LoadResult = {
  table: Map<string, ManifestRow>;
  entries: { entries: BuildEntry[] };
};

export class ManifestError extends Error {
  constructor(
    message: string,
    readonly path: string,
  ) {
    super(message);
    this.name = "ManifestError";
  }
}

function fail(path: string, message: string): never {
  throw new ManifestError(message, path);
}

function readJson(root: string, path: string): unknown {
  try {
    return JSON.parse(readFileSync(joinPath(root, path), "utf8"));
  } catch (error) {
    return fail(
      path,
      `cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function isSourcePath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("src/") &&
    !value.includes("\\") &&
    value.split("/").every((part) => part !== "" && part !== "." && part !== "..") &&
    !value.split("/").includes("test") &&
    !/(?:^|\/)(?:flow-harness|golden)\.(?:js|mjs|cjs)$/.test(value) &&
    !/\.(?:test|golden|snap)\.[^/]+$/.test(value) &&
    /\.tsx?$/.test(value)
  );
}

function sourceMode(root: string, source: string, owner: string): number {
  const path = joinPath(root, source);
  try {
    const stat = lstatSync(path);
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), `${source} is not a regular source file`);
    assert.ok(
      realpathSync(path).startsWith(`${realpathSync(joinPath(root, "src"))}${sep}`),
      `${source} resolves outside src/`,
    );
    return stat.mode & 0o777;
  } catch (error) {
    return fail(owner, `${source}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

type EntryState = {
  root: string;
  appConfig: AppConfig;
  ids: Set<string>;
  sources: Set<string>;
  outputs: string[];
};

function isBuildEntry(value: unknown): value is BuildEntry {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    Object.keys(row).sort().join(",") === "id,output,source" &&
    typeof row.id === "string" &&
    row.id.length > 0 &&
    isSourcePath(row.source) &&
    typeof row.output === "string" &&
    /^mods\/[^/]+\/(?:[\w.-]+\/)*[\w.-]+\.js$/.test(row.output)
  );
}

function parseBuildEntry(value: unknown, state: EntryState): BuildEntry {
  if (!isBuildEntry(value))
    return fail(BUILD_ENTRIES, "entry needs an id, src TypeScript source and mod-local JS output");
  const { root, appConfig, ids, sources, outputs } = state;
  const row = value;
  if (ids.has(row.id)) return fail(BUILD_ENTRIES, `duplicate entry id ${row.id}`);
  if (sources.has(row.source)) return fail(BUILD_ENTRIES, `duplicate entry source ${row.source}`);
  const output = deriveAppModuleOutput(appConfig, row.output);
  if (!output.startsWith(`mods/${appConfig.app_prefix}-`))
    return fail(
      BUILD_ENTRIES,
      `entry output ${output} does not use app_prefix ${appConfig.app_prefix}`,
    );
  ids.add(row.id);
  sources.add(row.source);
  outputs.push(output);
  sourceMode(root, row.source, BUILD_ENTRIES);
  return { id: deriveAppModuleName(appConfig, row.id), source: row.source, output };
}

function readBuildEntries(root: string, appConfig: AppConfig): BuildEntry[] {
  const value = readJson(root, BUILD_ENTRIES);
  if (!value || typeof value !== "object" || Array.isArray(value))
    return fail(BUILD_ENTRIES, 'manifest must be { "entries": [...] }');
  const entries = (value as { entries?: unknown }).entries;
  if (!Array.isArray(entries)) return fail(BUILD_ENTRIES, 'manifest must be { "entries": [...] }');
  const ids = new Set<string>();
  const sources = new Set<string>();
  const outputs: string[] = [];
  const state = { root, appConfig, ids, sources, outputs };
  const rows = entries.map((entry: unknown) => parseBuildEntry(entry, state));
  assertUniqueAppOutputs(outputs);
  return rows.length ? rows : fail(BUILD_ENTRIES, "at least one build entry is required");
}

function isNativeOutput(value: unknown): value is NativeOutput {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    isSourcePath(row.source) &&
    typeof row.output === "string" &&
    /^mods\/[^/]+\/(?:[\w.-]+\/)*[\w.-]+\.js$/.test(row.output) &&
    typeof row.packId === "string" &&
    /^(?:\.vite\/product\/)?(?:[\w.-]+\/)*[\w.-]+$/.test(row.packId)
  );
}

function nativeOutputs(root: string, appConfig: AppConfig): NativeOutput[] {
  if (!existsSync(joinPath(root, MODULE_OUTPUTS))) return [];
  const value = readJson(root, MODULE_OUTPUTS);
  if (!value || typeof value !== "object" || Array.isArray(value))
    return fail(MODULE_OUTPUTS, "native module inventory must be an object");
  const inventory = value as Record<string, unknown>;
  if (inventory.app_prefix !== appConfig.app_prefix || !Array.isArray(inventory.rows))
    return fail(MODULE_OUTPUTS, `native module inventory does not match ${appConfig.app_prefix}`);
  return inventory.rows.map((row: unknown) => {
    if (!isNativeOutput(row)) return fail(MODULE_OUTPUTS, "native module row is invalid");
    if (!row.output.startsWith(`mods/${appConfig.app_prefix}-`))
      return fail(MODULE_OUTPUTS, `native output ${row.output} has a stale product prefix`);
    sourceMode(root, row.source, MODULE_OUTPUTS);
    return row;
  });
}

export function loadManifests({
  root = ROOT,
  appConfig = appConfigFromEnvironment(process.env),
  includePackGraph = false,
}: { root?: string; appConfig?: AppConfig; includePackGraph?: boolean } = {}): LoadResult {
  const entries = { entries: readBuildEntries(root, appConfig) };
  const table = new Map<string, ManifestRow>();
  const add = (
    source: string,
    output: string,
    id: string,
    packId: string,
    kind: ManifestRow["kind"],
  ) => {
    if (table.has(output)) return fail(BUILD_ENTRIES, `duplicate output ${output}`);
    table.set(output, {
      kind,
      id,
      source,
      mode: sourceMode(root, source, BUILD_ENTRIES),
      consumers: [output.split("/")[1]],
      tests: [],
      layoutSlots: {},
      packId,
    });
  };
  for (const entry of entries.entries) add(entry.source, entry.output, entry.id, entry.id, "entry");
  if (includePackGraph)
    for (const row of nativeOutputs(root, appConfig))
      add(
        row.source,
        deriveAppModuleOutput(appConfig, row.output),
        row.source,
        row.packId,
        "native dependency",
      );
  assertUniqueAppOutputs([...table.keys()]);
  return { table, entries };
}

function joinPath(root: string, path: string): string {
  return resolve(root, path);
}
