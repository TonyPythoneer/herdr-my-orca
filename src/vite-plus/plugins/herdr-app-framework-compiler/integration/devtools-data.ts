import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import type {
  EncodedMap,
  InspectionSnapshot,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import {
  lookupOriginal,
  type OriginalPosition,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import {
  mergeBuild,
  snapshotPaths,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/snapshot-writer";

export type LoadedSnapshot =
  | { state: "none" }
  | { state: "unreadable"; error: string }
  | { state: "ready"; snapshot: InspectionSnapshot; stale: boolean; staleFiles: string[] };

export function readLatestSnapshot(
  root: string,
  mtimeOf?: (path: string) => number | undefined,
): LoadedSnapshot {
  const paths = snapshotPaths(root);
  if (!existsSync(paths.latest)) return { state: "none" };
  let buildId: string;
  try {
    const parsed = JSON.parse(readFileSync(paths.latest, "utf8")) as { buildId?: unknown };
    if (typeof parsed.buildId !== "string") throw new Error("latest.json has no buildId");
    buildId = parsed.buildId;
  } catch (error) {
    return {
      state: "unreadable",
      error: error instanceof Error ? error.message : String(error),
    };
  }
  const snapshot = mergeBuild(root, buildId);
  if (!snapshot) return { state: "none" };
  const defaultMtime = (path: string): number | undefined => {
    try {
      return statSync(path).mtimeMs;
    } catch {
      return undefined;
    }
  };
  const getMtime = mtimeOf ?? defaultMtime;
  const staleFiles: string[] = [];
  for (const module of snapshot.modules) {
    const absolute = join(root, module.source);
    const mtime = getMtime(absolute);
    if (mtime === undefined || mtime > snapshot.builtAt) staleFiles.push(module.source);
  }
  return { state: "ready", snapshot, stale: staleFiles.length > 0, staleFiles };
}

export type LookupInput = {
  moduleId?: string;
  target: "module" | "bundle";
  line: string;
  column: string;
};

export type LookupResult =
  | { ok: true; generated: string; original: OriginalPosition }
  | { ok: false; message: string };

function parseWhole(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const number = Number(trimmed);
  return Number.isInteger(number) ? number : null;
}

function bundleMapFor(
  loaded: Extract<LoadedSnapshot, { state: "ready" }>,
  readMap?: (file: string) => EncodedMap,
): EncodedMap | undefined {
  const entry = loaded.snapshot.entries[0];
  if (!entry?.bundleMapFile || !readMap) return undefined;
  try {
    return readMap(entry.bundleMapFile);
  } catch {
    return undefined;
  }
}

function moduleMapFor(
  loaded: Extract<LoadedSnapshot, { state: "ready" }>,
  moduleId?: string,
): EncodedMap | undefined {
  const module =
    loaded.snapshot.modules.find((item) => item.id === moduleId) ?? loaded.snapshot.modules[0];
  return module?.generated.map;
}

export function resolveLookup(
  loaded: LoadedSnapshot,
  input: LookupInput,
  readMap?: (file: string) => EncodedMap,
): LookupResult {
  const line = parseWhole(input.line);
  const column = parseWhole(input.column);
  if (line === null || column === null || line < 1 || column < 0) {
    return { ok: false, message: "Line and column must be whole numbers" };
  }
  if (loaded.state !== "ready") {
    return { ok: false, message: `No mapping at ${line}:${column}` };
  }
  const generated = `${line}:${column}`;
  const map =
    input.target === "bundle"
      ? bundleMapFor(loaded, readMap)
      : moduleMapFor(loaded, input.moduleId);
  if (!map) return { ok: false, message: `No mapping at ${generated}` };
  const original = lookupOriginal(map, line, column);
  if (!original) return { ok: false, message: `No mapping at ${generated}` };
  return { ok: true, generated, original };
}

export function pruneRolldownSessions(root: string, keep: number): string[] {
  const dir = join(root, "node_modules", ".rolldown");
  if (!existsSync(dir)) return [];
  const sessions = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const full = join(dir, entry.name);
      let mtime = 0;
      try {
        mtime = statSync(full).mtimeMs;
      } catch {
        mtime = 0;
      }
      return { path: full, mtime };
    })
    .sort((left, right) => right.mtime - left.mtime);
  const removed: string[] = [];
  for (const old of sessions.slice(Math.max(0, keep))) {
    rmSync(old.path, { recursive: true, force: true });
    removed.push(old.path);
  }
  return removed;
}
