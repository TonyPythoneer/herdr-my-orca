import { mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { test } from "vite-plus/test";
import {
  assertDistInventory,
  deleteBlockers,
  executeApply,
  planApply,
  planDelete,
} from "@/vite-plus/tasks/deploy/apply";

const ENTRY_OUTPUTS = new Set(["mods/orca-a/main.js", "mods/orca-new/main.js"]);

const DIST: Record<string, string> = {
  "mods/orca-a/main.js": "new main",
  "mods/orca-a/mod.json": "{}",
  "mods/orca-new/main.js": "added mod",
  "layouts/orca.json": "layout",
  "keys.json": "repo keys",
  "programs.json": "repo programs",
  "settings.json": "repo settings",
};

const LIVE: Record<string, string> = {
  "mods/orca-a/main.js": "old main",
  "mods/orca-a/mod.json": "{}",
  "mods/orca-a/retired.py": "stale",
  "mods/orca-a/jsconfig.json": "editor",
  "mods/orca-a/gpui-kit.d.ts": "typings",
  "mods/orca-gone/main.js": "retired mod",
  "mods/orca-gone/jsconfig.json": "editor",
  "mods/orca-empty/jsconfig.json": "editor",
  "mods/agents/main.js": "host mod",
  "layouts/orca.svg": "stale owned layout file",
  "layouts/win98.json": "other layout",
  "keys.json": "user keys",
  "programs.json": "user programs",
  "settings.json": "user settings",
  "view.json": "user state",
};

async function seed(dir: string, files: Record<string, string>): Promise<void> {
  for (const [path, body] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), body);
  }
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort();
}

async function withDirs(body: (dist: string, home: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "apply-"));
  try {
    await body(join(dir, "dist"), join(dir, "home"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test.concurrent("apply updates the single Orca delivery and preserves host settings", async ({
  expect,
}) => {
  await withDirs(async (dist, home) => {
    await seed(dist, DIST);
    await seed(home, LIVE);

    const plan = await planApply(dist, home, ENTRY_OUTPUTS);
    expect(plan).toEqual({
      copies: ["layouts/orca.json", "mods/orca-a/main.js", "mods/orca-new/main.js"],
      deletes: ["layouts/orca.svg", "mods/orca-a/retired.py"],
      retiredMods: ["orca-empty", "orca-gone"],
      preserved: ["keys.json", "programs.json", "settings.json"],
    });
    await executeApply(dist, home, plan);

    expect(await readFile(join(home, "mods/orca-a/main.js"), "utf8")).toBe("new main");
    expect(await readFile(join(home, "keys.json"), "utf8")).toBe("user keys");
    for (const [path, body] of [
      ["settings.json", "user settings"],
      ["view.json", "user state"],
      ["mods/agents/main.js", "host mod"],
      ["layouts/win98.json", "other layout"],
      ["mods/orca-a/jsconfig.json", "editor"],
      ["mods/orca-a/gpui-kit.d.ts", "typings"],
    ]) {
      expect(await readFile(join(home, path), "utf8")).toBe(body);
    }
    for (const path of [
      "layouts/orca.svg",
      "mods/orca-a/retired.py",
      "mods/orca-gone",
      "mods/orca-empty",
    ])
      await expect(stat(join(home, path))).rejects.toThrow();
    const files = await listFiles(home);
    expect(files.filter((path) => path.endsWith(".apply-tmp"))).toEqual([]);
    expect((await planApply(dist, home, ENTRY_OUTPUTS)).copies).toEqual([]);
  });
});

test.concurrent.for([
  {
    name: "order",
    dist: {
      "mods/orca/main.js": "new main",
      "mods/orca/lazy-a-2.js": "new chunk",
      "mods/orca/zz-shared.js": "new shared",
    },
    live: {
      "mods/orca/main.js": "old main",
      "mods/orca/lazy-a-1.js": "old chunk",
    },
    copies: ["mods/orca/lazy-a-2.js", "mods/orca/zz-shared.js", "mods/orca/main.js"],
    deletes: ["mods/orca/lazy-a-1.js"],
    gone: ["mods/orca/lazy-a-1.js"],
  },
  {
    name: "case-only rename",
    dist: {
      "mods/orca/main.js": "new main",
      "mods/orca/lazy-file-1.js": "new chunk",
    },
    live: {
      "mods/orca/main.js": "old main",
      "mods/orca/lazy-File-1.js": "old chunk",
    },
    copies: ["mods/orca/lazy-file-1.js", "mods/orca/main.js"],
    deletes: ["mods/orca/lazy-File-1.js"],
    gone: [] as string[],
  },
])("apply copies chunks before entries and deletes last: $name", async (row, { expect }) => {
  await withDirs(async (dist, home) => {
    await seed(dist, row.dist);
    await seed(home, row.live);
    const plan = await planApply(dist, home, new Set(["mods/orca/main.js"]));
    expect(plan.copies).toEqual(row.copies);
    expect(plan.deletes).toEqual(row.deletes);
    await executeApply(dist, home, plan);
    expect(await readFile(join(home, "mods/orca/main.js"), "utf8")).toBe("new main");
    for (const [path, body] of Object.entries(row.dist)) {
      expect(await readFile(join(home, path), "utf8")).toBe(body);
    }
    for (const path of row.gone) {
      await expect(stat(join(home, path))).rejects.toThrow();
    }
  });
});

test.concurrent.for([
  { name: "a symlinked app mod", link: "mods/orca-a", error: "symlink" },
  { name: "a symlinked layouts folder", link: "layouts", error: "symlink" },
])("refuses to write through $name", async (row, { expect }) => {
  await withDirs(async (dist, home) => {
    await seed(dist, DIST);
    const elsewhere = join(dirname(home), "elsewhere");
    await seed(elsewhere, { "stale.txt": "outside home" });
    await mkdir(join(home, "mods"), { recursive: true });
    await symlink(elsewhere, join(home, row.link));
    await expect(planApply(dist, home, ENTRY_OUTPUTS)).rejects.toThrow(row.error);
  });
});

test.concurrent("apply refuses a symlinked mods root when retiring a mod", async ({ expect }) => {
  await withDirs(async (dist, home) => {
    await seed(dist, { "mods/orca-a/main.js": "same" });
    const elsewhere = join(dirname(home), "elsewhere");
    await seed(elsewhere, {
      "orca-a/main.js": "same",
      "orca-gone/main.js": "retired",
    });
    await mkdir(home, { recursive: true });
    await symlink(elsewhere, join(home, "mods"));
    await expect(planApply(dist, home, ENTRY_OUTPUTS)).rejects.toThrow("symlink");
    await expect(readFile(join(elsewhere, "orca-gone/main.js"), "utf8")).resolves.toBe("retired");
  });
});

test.concurrent("apply refuses a symlinked delivered file even when content matches", async ({
  expect,
}) => {
  await withDirs(async (dist, home) => {
    await seed(dist, { "mods/orca-a/main.js": "same" });
    const elsewhere = join(dirname(home), "main.js");
    await mkdir(join(home, "mods/orca-a"), { recursive: true });
    await writeFile(elsewhere, "same");
    await symlink(elsewhere, join(home, "mods/orca-a/main.js"));

    await expect(planApply(dist, home, ENTRY_OUTPUTS)).rejects.toThrow("is a symlink");
  });
});

test.concurrent.for([
  { name: "matches", expected: Object.keys(DIST), error: undefined },
  {
    name: "lacks a file",
    expected: [...Object.keys(DIST), "mods/orca-b/main.js"],
    error: "missing mods/orca-b/main.js",
  },
  {
    name: "has a stray file",
    expected: Object.keys(DIST).slice(1),
    error: "extra   mods/orca-a/main.js",
  },
])("dist inventory check when dist $name", async (row, { expect }) => {
  await withDirs(async (dist) => {
    await seed(dist, DIST);
    const check = assertDistInventory(dist, row.expected);
    await (row.error
      ? expect(check).rejects.toThrow(row.error)
      : expect(check).resolves.toBeUndefined());
  });
});

const STOPPED = {
  ok: false,
  output: "herdr-app: no Herdr window at x.sock: No such file or directory",
};

test.concurrent("--delete removes only the app's mods, layouts and themes", async ({ expect }) => {
  await withDirs(async (_dist, home) => {
    await seed(home, {
      ...LIVE,
      "mods/orca/mod.json": '{"place":"none"}',
      "themes/orca-dark.json": "theme",
      "themes/atom-one-dark.json": "shared theme",
      "themes/win98.json": "other theme",
      "shared.json": '{"layout":"main","orca-files.openIn":"x"}',
    });
    const plan = await planDelete(home);
    expect(plan).toEqual({
      copies: [],
      deletes: ["layouts/orca.svg", "themes/orca-dark.json"],
      retiredMods: ["orca", "orca-a", "orca-empty", "orca-gone"],
      preserved: [],
    });
    await executeApply("", home, plan);
    expect(await listFiles(home)).toEqual(
      [
        "keys.json",
        "layouts/win98.json",
        "mods/agents/main.js",
        "programs.json",
        "settings.json",
        "shared.json",
        "themes/atom-one-dark.json",
        "themes/win98.json",
        "view.json",
      ].sort(),
    );
    expect(await planDelete(home)).toEqual({
      copies: [],
      deletes: [],
      retiredMods: [],
      preserved: [],
    });
  });
});

test.concurrent("--delete plans owned layouts when mods is absent", async ({ expect }) => {
  await withDirs(async (_dist, home) => {
    await seed(home, { "layouts/orca.old.json": "stale layout" });
    await expect(planDelete(home)).resolves.toEqual({
      copies: [],
      deletes: ["layouts/orca.old.json"],
      retiredMods: [],
      preserved: [],
    });
  });
});

test.concurrent("--delete refuses a symlinked app mod", async ({ expect }) => {
  await withDirs(async (dist, home) => {
    await seed(dist, DIST);
    await mkdir(join(home, "mods"), { recursive: true });
    await symlink(join(dist, "mods/orca-a"), join(home, "mods/orca-a"));
    await expect(planDelete(home)).rejects.toThrow("symlink");
  });
});

test.concurrent.for([
  {
    name: "saved and running elsewhere",
    shared: '{"layout":"main"}',
    status: { ok: true, output: '{"layout":"main"}' },
    blocked: [],
  },
  {
    name: "no saved selection, status unavailable",
    shared: undefined,
    status: STOPPED,
    blocked: ["could not verify the running window layout"],
  },
  {
    name: "saved selection is the app",
    shared: '{"layout":"orca"}',
    status: STOPPED,
    blocked: ['shared.json selects layout "orca"', "could not verify the running window layout"],
  },
  {
    name: "saved selection unreadable",
    shared: "{oops",
    status: STOPPED,
    blocked: ["shared.json is not valid JSON", "could not verify the running window layout"],
  },
  {
    name: "running window shows the app",
    shared: '{"layout":"main"}',
    status: { ok: true, output: '{"layout":"orca"}' },
    blocked: ['the running window shows layout "orca"'],
  },
  {
    name: "status output is not JSON",
    shared: undefined,
    status: { ok: true, output: "WARN noise" },
    blocked: ["could not verify the running window layout"],
  },
  {
    name: "status unreachable (socket)",
    shared: undefined,
    status: { ok: false, output: "path must be shorter than SUN_LEN" },
    blocked: ["could not verify the running window layout"],
  },
  {
    name: "status omits layout",
    shared: undefined,
    status: { ok: true, output: '{"active":true}' },
    blocked: ["could not verify the running window layout"],
  },
  {
    name: "status layout is not a string",
    shared: undefined,
    status: { ok: true, output: '{"layout":null}' },
    blocked: ["could not verify the running window layout"],
  },
])("--delete blockers when $name", async (row, { expect }) => {
  await withDirs(async (_dist, home) => {
    await mkdir(home, { recursive: true });
    if (row.shared !== undefined) await writeFile(join(home, "shared.json"), row.shared);
    expect(await deleteBlockers(home, row.status)).toEqual(row.blocked);
  });
});
