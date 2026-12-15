import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite-plus";
import {
  INSPECTION_LIMITS,
  INSPECTION_SCHEMA,
  type EntrySnapshot,
  type InspectionLimits,
  type InspectionSnapshot,
  type ModuleInspection,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import type { InspectionSession } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/session";

export function snapshotPaths(root: string): {
  dir: string;
  latest: string;
  marker: string;
  build: (buildId: string) => string;
  entry: (buildId: string, entryName: string) => string;
} {
  const dir = join(root, ".vite", "herdr-inspect");
  return {
    dir,
    latest: join(dir, "latest.json"),
    marker: join(dir, "devtools.pid"),
    build: (buildId: string) => join(dir, buildId),
    entry: (buildId: string, entryName: string) => join(dir, buildId, `${entryName}.json`),
  };
}

function writeAtomic(path: string, text: string): void {
  mkdirSync(join(path, ".."), { recursive: true });
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, text);
  renameSync(temporary, path);
}

function clipModule(module: ModuleInspection, limits: InspectionLimits): ModuleInspection {
  if (module.generated.code.length <= limits.codeChars) return module;
  return {
    ...module,
    truncated: true,
    generated: {
      code: module.generated.code.slice(0, limits.codeChars),
      map: module.generated.map,
    },
  };
}

function pruneBuilds(root: string, keep: number): void {
  const paths = snapshotPaths(root);
  if (!existsSync(paths.dir)) return;
  const builds = readdirSync(paths.dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const full = join(paths.dir, entry.name);
      let mtime = 0;
      try {
        mtime = statSync(full).mtimeMs;
      } catch {
        mtime = 0;
      }
      return { path: full, mtime };
    })
    .sort((left, right) => right.mtime - left.mtime);
  for (const old of builds.slice(keep)) {
    rmSync(old.path, { recursive: true, force: true });
  }
}

export function writeEntrySnapshot(
  root: string,
  part: EntrySnapshot,
  limits: InspectionLimits = INSPECTION_LIMITS,
): void {
  const paths = snapshotPaths(root);
  const clipped: EntrySnapshot = {
    ...part,
    modules: part.modules.map((module) => clipModule(module, limits)),
  };
  writeAtomic(paths.entry(part.buildId, part.entry.name), JSON.stringify(clipped));
  writeAtomic(paths.latest, JSON.stringify({ buildId: part.buildId }));
  pruneBuilds(root, limits.snapshots);
}

function entryFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...entryFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".json")) found.push(full);
  }
  return found.sort();
}

export function mergeBuild(root: string, buildId: string): InspectionSnapshot | undefined {
  const paths = snapshotPaths(root);
  const dir = paths.build(buildId);
  if (!existsSync(dir)) return undefined;
  let parts: EntrySnapshot[] = [];
  try {
    parts = entryFiles(dir).map((file) => JSON.parse(readFileSync(file, "utf8")) as EntrySnapshot);
  } catch {
    return undefined;
  }
  if (parts.length === 0) return undefined;
  const first = parts[0]!;
  return {
    schema: INSPECTION_SCHEMA,
    buildId: first.buildId,
    profile: first.profile,
    builtAt: Math.max(...parts.map((part) => part.builtAt)),
    status: parts.some((part) => part.status === "failed") ? "failed" : "built",
    entries: parts.map((part) => part.entry),
    modules: parts.flatMap((part) => part.modules),
    diagnostics: parts.flatMap((part) => part.diagnostics),
  };
}

export function inspectionWriter(options: {
  root: string;
  buildId: string;
  profile: string;
  entryName: string;
  session: InspectionSession;
}): Plugin {
  const { root, buildId, profile, entryName, session } = options;
  let entry = { name: entryName, bundleFile: "", bundleMapFile: "" };
  const write = (status: "built" | "failed"): void => {
    writeEntrySnapshot(root, {
      schema: INSPECTION_SCHEMA,
      buildId,
      profile,
      builtAt: Date.now(),
      status,
      entry,
      modules: session.modules(),
      diagnostics: session.allDiagnostics(),
    });
  };
  return {
    name: "orca:herdr-inspection-writer",
    buildStart(): void {
      session.reset();
      entry = { name: entryName, bundleFile: "", bundleMapFile: "" };
    },
    buildEnd(error): void {
      if (error) write("failed");
    },
    writeBundle(bundleOptions, bundle): void {
      const dir = bundleOptions.dir ?? "";
      const chunk = Object.values(bundle).find((item) => item.type === "chunk");
      const fileName = chunk?.fileName ?? "";
      const bundleFile = dir && fileName ? join(dir, fileName) : fileName;
      entry = { name: entryName, bundleFile, bundleMapFile: bundleFile ? `${bundleFile}.map` : "" };
      write("built");
    },
  };
}
