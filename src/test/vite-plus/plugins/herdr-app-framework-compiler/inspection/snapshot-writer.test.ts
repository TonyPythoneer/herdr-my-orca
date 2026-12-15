import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import {
  INSPECTION_SCHEMA,
  type ModuleInspection,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import { createInspectionSession } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/session";
import {
  inspectionWriter,
  mergeBuild,
  snapshotPaths,
  writeEntrySnapshot,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/snapshot-writer";

function tempRoot(): string {
  return mkdtempSync(join(tmpdir(), "herdr-inspect-"));
}

function moduleOf(id: string, code = "code"): ModuleInspection {
  return {
    id,
    source: `${id}.herdr`,
    transforms: [],
    truncated: false,
    timings: [],
    generated: {
      code,
      map: { version: 3, sources: [`${id}.herdr`], names: [], mappings: "AAAA" },
    },
    diagnostics: [],
  };
}

function chunkHook(fileName: string): { dir: string } {
  return { dir: "/tmp/out" };
}

test.concurrent("keeps both entries when two writers interleave", async () => {
  const root = tempRoot();
  try {
    const sessionA = createInspectionSession();
    const sessionB = createInspectionSession();
    sessionA.add(moduleOf("a.herdr"));
    sessionB.add(moduleOf("b.herdr"));
    const writerA = inspectionWriter({
      root,
      buildId: "build-1",
      profile: "debug",
      entryName: "orca",
      session: sessionA,
    });
    const writerB = inspectionWriter({
      root,
      buildId: "build-1",
      profile: "debug",
      entryName: "pi-provider",
      session: sessionB,
    });
    const startA = writerA.buildStart as (this: unknown) => void;
    const startB = writerB.buildStart as (this: unknown) => void;
    const writeA = writerA.writeBundle as (
      this: unknown,
      options: { dir: string },
      bundle: Record<string, { type: "chunk"; fileName: string }>,
    ) => void;
    const writeB = writerB.writeBundle as typeof writeA;
    startA.call(writerA);
    startB.call(writerB);
    sessionA.add(moduleOf("a.herdr"));
    sessionB.add(moduleOf("b.herdr"));
    writeA.call(writerA, chunkHook("orca.js"), { chunk: { type: "chunk", fileName: "orca.js" } });
    writeB.call(writerB, chunkHook("pi.js"), { chunk: { type: "chunk", fileName: "pi.js" } });
    const merged = mergeBuild(root, "build-1");
    expect(merged?.entries.map((entry) => entry.name).sort()).toEqual(["orca", "pi-provider"]);
    expect(merged?.modules.map((item) => item.id).sort()).toEqual(["a.herdr", "b.herdr"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent("marks the merged build failed when any entry failed", async () => {
  const root = tempRoot();
  try {
    writeEntrySnapshot(root, {
      schema: INSPECTION_SCHEMA,
      buildId: "build-2",
      profile: "debug",
      builtAt: Date.now(),
      status: "failed",
      entry: { name: "orca", bundleFile: "", bundleMapFile: "" },
      modules: [],
      diagnostics: [{ rule: "R2", message: "bad", file: "a.herdr", line: 1, column: 1 }],
    });
    writeEntrySnapshot(root, {
      schema: INSPECTION_SCHEMA,
      buildId: "build-2",
      profile: "debug",
      builtAt: Date.now(),
      status: "built",
      entry: { name: "pi", bundleFile: "pi.js", bundleMapFile: "pi.js.map" },
      modules: [moduleOf("b.herdr")],
      diagnostics: [],
    });
    expect(mergeBuild(root, "build-2")?.status).toBe("failed");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent("writes a failed part from buildEnd(error) with the collected diagnostics", async () => {
  const root = tempRoot();
  try {
    const session = createInspectionSession();
    session.diagnostics([{ rule: "R3", message: "oops", file: "a.herdr", line: 2, column: 3 }]);
    const writer = inspectionWriter({
      root,
      buildId: "build-3",
      profile: "debug",
      entryName: "orca",
      session,
    });
    (writer.buildStart as () => void).call(writer);
    session.diagnostics([{ rule: "R3", message: "oops", file: "a.herdr", line: 2, column: 3 }]);
    (writer.buildEnd as (error: Error) => void).call(writer, new Error("boom"));
    const merged = mergeBuild(root, "build-3");
    expect(merged?.status).toBe("failed");
    expect(merged?.diagnostics[0]?.message).toBe("oops");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent("points latest.json at the newest buildId", async () => {
  const root = tempRoot();
  try {
    for (const buildId of ["build-a", "build-b"]) {
      writeEntrySnapshot(root, {
        schema: INSPECTION_SCHEMA,
        buildId,
        profile: "debug",
        builtAt: Date.now(),
        status: "built",
        entry: { name: "orca", bundleFile: "orca.js", bundleMapFile: "orca.js.map" },
        modules: [],
        diagnostics: [],
      });
    }
    const latest = JSON.parse(readFileSync(snapshotPaths(root).latest, "utf8")) as {
      buildId: string;
    };
    expect(latest.buildId).toBe("build-b");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent("keeps only the newest 10 build directories", async () => {
  const root = tempRoot();
  try {
    for (let index = 0; index < 12; index += 1) {
      writeEntrySnapshot(root, {
        schema: INSPECTION_SCHEMA,
        buildId: `build-${String(index).padStart(2, "0")}`,
        profile: "debug",
        builtAt: Date.now(),
        status: "built",
        entry: { name: "orca", bundleFile: "", bundleMapFile: "" },
        modules: [],
        diagnostics: [],
      });
    }
    const paths = snapshotPaths(root);
    const dirs = readdirSync(paths.dir, { withFileTypes: true }).filter((entry) =>
      entry.isDirectory(),
    );
    expect(dirs).toHaveLength(10);
    expect(existsSync(paths.latest)).toBe(true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent("writes atomically through a temporary file", async () => {
  const root = tempRoot();
  try {
    writeEntrySnapshot(root, {
      schema: INSPECTION_SCHEMA,
      buildId: "build-atomic",
      profile: "debug",
      builtAt: Date.now(),
      status: "built",
      entry: { name: "orca", bundleFile: "", bundleMapFile: "" },
      modules: [moduleOf("a.herdr")],
      diagnostics: [],
    });
    const paths = snapshotPaths(root);
    const target = paths.entry("build-atomic", "orca");
    expect(existsSync(target)).toBe(true);
    expect(existsSync(`${target}.tmp`)).toBe(false);
    expect(JSON.parse(readFileSync(target, "utf8")).schema).toBe(INSPECTION_SCHEMA);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent("reads entry snapshots nested under the pack name", async () => {
  const root = tempRoot();
  try {
    writeEntrySnapshot(root, {
      schema: INSPECTION_SCHEMA,
      buildId: "build-nested",
      profile: "debug",
      builtAt: Date.now(),
      status: "built",
      entry: { name: "mods/orca/main", bundleFile: "main.js", bundleMapFile: "main.js.map" },
      modules: [moduleOf("nested.herdr")],
      diagnostics: [],
    });
    const merged = mergeBuild(root, "build-nested");
    expect(merged?.entries.map((entry) => entry.name)).toEqual(["mods/orca/main"]);
    expect(merged?.modules.map((item) => item.id)).toEqual(["nested.herdr"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent("clips oversized generated code", async () => {
  const root = tempRoot();
  try {
    writeEntrySnapshot(root, {
      schema: INSPECTION_SCHEMA,
      buildId: "build-big",
      profile: "debug",
      builtAt: Date.now(),
      status: "built",
      entry: { name: "orca", bundleFile: "", bundleMapFile: "" },
      modules: [moduleOf("big.herdr", "x".repeat(250_000))],
      diagnostics: [],
    });
    const merged = mergeBuild(root, "build-big");
    expect(merged?.modules[0]?.generated.code).toHaveLength(200_000);
    expect(merged?.modules[0]?.truncated).toBe(true);
    expect(merged?.modules[0]?.generated.map.mappings).toBe("AAAA");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
