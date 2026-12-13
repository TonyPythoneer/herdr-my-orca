import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import {
  INSPECTION_SCHEMA,
  type ModuleInspection,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import { createRecorder } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/recorder";
import {
  appendBridgeAction,
  findBridgeReference,
  highlightSourceId,
  pruneRolldownSessions,
  readLatestSnapshot,
  resolveLookup,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-data";
import {
  snapshotPaths,
  writeEntrySnapshot,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/snapshot-writer";
import {
  compileFixture,
  FIXTURE_SOURCE,
} from "@/test/vite-plus/plugins/herdr-app-framework-compiler/inspection/fixture-compiler";

function fixtureModule(): ModuleInspection {
  const { code, map } = compileFixture(FIXTURE_SOURCE, createRecorder());
  return {
    id: "fixture.herdr",
    source: "fixture.herdr",
    transforms: [],
    truncated: false,
    timings: [],
    generated: { code, map },
    diagnostics: [],
  };
}

function writeSnapshot(root: string, builtAt: number): void {
  writeEntrySnapshot(root, {
    schema: INSPECTION_SCHEMA,
    buildId: "build-data",
    profile: "debug",
    builtAt,
    status: "built",
    entry: { name: "orca", bundleFile: "orca.js", bundleMapFile: "orca.js.map" },
    modules: [fixtureModule()],
    diagnostics: [],
  });
}

test.each([
  ["no latest.json", "none"],
  ["unreadable latest.json", "unreadable"],
  ["sources older than builtAt", "ready, stale false"],
  ["one source newer than builtAt", "ready, stale true"],
  ["deleted source", "ready, stale true"],
] as const)("readLatestSnapshot: %s -> %s", (label, expected) => {
  const root = mkdtempSync(join(tmpdir(), "herdr-data-"));
  try {
    const builtAt = 1_000_000;
    if (label === "no latest.json") {
      expect(readLatestSnapshot(root)).toEqual({ state: "none" });
      return;
    }
    if (label === "unreadable latest.json") {
      const paths = snapshotPaths(root);
      mkdirSync(paths.dir, { recursive: true });
      writeFileSync(paths.latest, "{");
      const loaded = readLatestSnapshot(root);
      expect(loaded.state).toBe("unreadable");
      expect(expected).toBe("unreadable");
      return;
    }
    writeSnapshot(root, builtAt);
    const sourcePath = join(root, "fixture.herdr");
    let mtimeOf: ((path: string) => number | undefined) | undefined;
    if (label === "sources older than builtAt") {
      mtimeOf = () => builtAt - 1;
    } else if (label === "one source newer than builtAt") {
      mtimeOf = (path) => (path === sourcePath ? builtAt + 1 : builtAt - 1);
    } else {
      mtimeOf = () => undefined;
    }
    const loaded = readLatestSnapshot(root, mtimeOf);
    expect(loaded.state).toBe("ready");
    if (loaded.state !== "ready") return;
    if (label === "sources older than builtAt") {
      expect(loaded.stale).toBe(false);
      expect(loaded.staleFiles).toEqual([]);
    } else {
      expect(loaded.stale).toBe(true);
      expect(loaded.staleFiles).toEqual(["fixture.herdr"]);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.each([
  [
    "not a number",
    { moduleId: "fixture.herdr", target: "module", line: "x", column: "0" },
    { ok: false, message: "Line and column must be whole numbers" },
  ],
  [
    "out of range",
    { moduleId: "fixture.herdr", target: "module", line: "999", column: "0" },
    { ok: false, message: "No mapping at 999:0" },
  ],
] as const)("resolveLookup: %s", (_label, input, expected) => {
  const loaded = {
    state: "ready" as const,
    stale: false,
    staleFiles: [],
    snapshot: {
      schema: INSPECTION_SCHEMA,
      buildId: "build-data",
      profile: "debug",
      builtAt: 1,
      status: "built" as const,
      entries: [{ name: "orca", bundleFile: "orca.js", bundleMapFile: "orca.js.map" }],
      modules: [fixtureModule()],
      diagnostics: [],
    },
  };
  expect(resolveLookup(loaded, input)).toEqual(expected);
});

test("resolveLookup maps the generated text() call back to the <text> open tag", () => {
  const module = fixtureModule();
  const index = module.generated.code.indexOf("text()");
  const before = module.generated.code.slice(0, index);
  const line = before.split("\n").length;
  const column = index - (before.lastIndexOf("\n") + 1);
  const loaded = {
    state: "ready" as const,
    stale: false,
    staleFiles: [] as string[],
    snapshot: {
      schema: INSPECTION_SCHEMA,
      buildId: "build-data",
      profile: "debug",
      builtAt: 1,
      status: "built" as const,
      entries: [{ name: "orca", bundleFile: "orca.js", bundleMapFile: "orca.js.map" }],
      modules: [module],
      diagnostics: [],
    },
  };
  const result = resolveLookup(loaded, {
    moduleId: "fixture.herdr",
    target: "module",
    line: String(line),
    column: String(column),
  });
  expect(result).toEqual({
    ok: true,
    generated: `${line}:${column}`,
    original: { source: "fixture.herdr", line: 1, column: 24 },
  });
});

test("resolveLookup(bundle) reads entries[].bundleMapFile", () => {
  const module = fixtureModule();
  const loaded = {
    state: "ready" as const,
    stale: false,
    staleFiles: [] as string[],
    snapshot: {
      schema: INSPECTION_SCHEMA,
      buildId: "build-data",
      profile: "debug",
      builtAt: 1,
      status: "built" as const,
      entries: [{ name: "orca", bundleFile: "orca.js", bundleMapFile: "bundle.js.map" }],
      modules: [module],
      diagnostics: [],
    },
  };
  const result = resolveLookup(loaded, { target: "bundle", line: "1", column: "0" }, (file) => {
    expect(file).toBe("bundle.js.map");
    return module.generated.map;
  });
  expect(result.ok).toBe(true);
});

test("pruneRolldownSessions keeps the newest 3 session directories", () => {
  const root = mkdtempSync(join(tmpdir(), "herdr-rolldown-"));
  try {
    const dir = join(root, "node_modules", ".rolldown");
    for (const name of ["s1", "s2", "s3", "s4"]) {
      mkdirSync(join(dir, name), { recursive: true });
      writeFileSync(join(dir, name, "meta.json"), "{}");
    }
    const removed = pruneRolldownSessions(root, 3);
    expect(removed).toHaveLength(1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

import { readFileSync } from "node:fs";

const TREE_FIXTURE = {
  tree: {
    views: [
      {
        runtimeInstanceId: 7,
        renderId: 42,
        nodes: [
          { nodeId: 3, kind: "unobserved", sourceId: "src/app/A.herdr#L1:C1" },
          { nodeId: 9, kind: "observed", sourceId: "src/app/A.herdr#L2:C3" },
        ],
      },
    ],
  },
};

test.each([
  [
    "found observed node",
    "src/app/A.herdr#L2:C3",
    { runtimeInstanceId: 7, renderId: 42, nodeId: 9 },
  ],
  ["skips unobserved node", "src/app/A.herdr#L1:C1", undefined],
  ["missing sourceId", "src/app/Missing.herdr#L9:C9", undefined],
] as const)("findBridgeReference: %s", (_label, sourceId, expected) => {
  expect(findBridgeReference(TREE_FIXTURE, sourceId)).toEqual(expected);
});

test("highlightSourceId writes highlight then clearHighlights to actions.json", () => {
  const dir = mkdtempSync(join(tmpdir(), "herdr-bridge-"));
  try {
    writeFileSync(join(dir, "tree.json"), JSON.stringify(TREE_FIXTURE));
    const found = highlightSourceId(dir, "src/app/A.herdr#L2:C3");
    expect(found).toEqual({ runtimeInstanceId: 7, renderId: 42, nodeId: 9 });
    let actions = JSON.parse(readFileSync(join(dir, "actions.json"), "utf8")) as unknown[];
    expect(actions).toEqual([
      { seq: 1, name: "highlight", args: [{ runtimeInstanceId: 7, renderId: 42, nodeId: 9 }] },
    ]);
    const cleared = highlightSourceId(dir, undefined);
    expect(cleared).toBeUndefined();
    actions = JSON.parse(readFileSync(join(dir, "actions.json"), "utf8")) as unknown[];
    expect(actions).toHaveLength(2);
    expect(actions[1]).toEqual({ seq: 2, name: "clearHighlights", args: [] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("appendBridgeAction continues seq from existing history", () => {
  const dir = mkdtempSync(join(tmpdir(), "herdr-bridge-"));
  try {
    writeFileSync(
      join(dir, "actions.json"),
      JSON.stringify([{ seq: 641, name: "setRecording", args: [true] }]),
    );
    const action = appendBridgeAction(dir, "highlight", [{ nodeId: 1 }]);
    expect(action.seq).toBe(642);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
