import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, vi } from "vite-plus/test";
import { assertDistInventory, executeApply, planApply } from "@/vite-plus/tasks/deploy/apply";
import { componentTreeBuildOptions } from "@/vite-plus/config/instrumentation";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const VPX = join(ROOT, "node_modules/.bin/vpx");

async function withTemp(body: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "tooling-pilot-"));
  try {
    await body(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function seed(dir: string, files: Record<string, string>): Promise<void> {
  for (const [path, body] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), body);
  }
}

type CliResult = { code: number | null; stdout: string; stderr: string };

async function runCli(
  script: string,
  args: string[],
  env: NodeJS.ProcessEnv = {},
): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(VPX, ["--tsconfig", "tsconfig.layout.json", script, ...args], {
      cwd: ROOT,
      env: { ...process.env, ...env },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

async function fakeHerdrApp(bin: string, script: string): Promise<void> {
  await mkdir(bin, { recursive: true });
  await writeFile(join(bin, "herdr-app"), script);
  await chmod(join(bin, "herdr-app"), 0o755);
}

test("dist inventory rethrows filesystem errors other than ENOENT", async () => {
  await withTemp(async (dir) => {
    const file = join(dir, "not-a-directory");
    await writeFile(file, "content");
    await assert.rejects(assertDistInventory(file, []), (error: NodeJS.ErrnoException) => {
      assert.equal(error.code, "ENOTDIR");
      return true;
    });
    await assert.rejects(assertDistInventory(join(dir, "missing"), ["a.js"]), /missing a\.js/);
  });
});

test("executeApply keeps the temporary file for EEXIST and removes it for other failures", async () => {
  await withTemp(async (dir) => {
    const dist = join(dir, "dist");
    const home = join(dir, "home");
    await seed(dist, { "a.js": "new" });
    await mkdir(home, { recursive: true });
    await writeFile(join(home, "a.js.apply-tmp"), "existing");
    await assert.rejects(
      executeApply(dist, home, { copies: ["a.js"], deletes: [], retiredMods: [], preserved: [] }),
      (error: NodeJS.ErrnoException) => error.code === "EEXIST",
    );
    assert.equal(await readFile(join(home, "a.js.apply-tmp"), "utf8"), "existing");
    await rm(join(home, "a.js.apply-tmp"));

    await assert.rejects(
      executeApply(dist, home, {
        copies: ["missing.js"],
        deletes: [],
        retiredMods: [],
        preserved: [],
      }),
      (error: NodeJS.ErrnoException) => error.code === "ENOENT",
    );
    await assert.rejects(stat(join(home, "missing.js.apply-tmp")));
  });
});

test("executeApply reports a verified copy whose source is a device node", async () => {
  await withTemp(async (dir) => {
    const dist = join(dir, "dist");
    const home = join(dir, "home");
    await mkdir(dist, { recursive: true });
    await mkdir(home, { recursive: true });
    await symlink("/dev/null", join(dist, "null.txt"));
    await assert.rejects(
      executeApply(dist, home, {
        copies: ["null.txt"],
        deletes: [],
        retiredMods: [],
        preserved: [],
      }),
      /verify failed: null\.txt differs from dist/,
    );
  });
});

test("remove-live reports blockers and leaves the live installation untouched", async () => {
  await withTemp(async (dir) => {
    const home = join(dir, "home");
    const bin = join(dir, "bin");
    await seed(home, {
      "mods/orca-a/main.js": "old",
      "shared.json": JSON.stringify({ layout: "orca" }),
    });
    await fakeHerdrApp(bin, '#!/bin/sh\necho \'{"layout":"orca"}\'\n');
    const result = await runCli("src/vite-plus/tasks/deploy/apply.ts", ["--delete"], {
      HERDR_APP_HOME: home,
      PATH: `${bin}:${process.env.PATH ?? ""}`,
    });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /BLOCKED shared\.json selects layout "orca"/);
    assert.match(result.stderr, /BLOCKED the running window shows layout "orca"/);
    assert.equal(await readFile(join(home, "mods/orca-a/main.js"), "utf8"), "old");
  });
});

test("remove-live deletes owned mods after a successful host check", async () => {
  await withTemp(async (dir) => {
    const home = join(dir, "home");
    const bin = join(dir, "bin");
    await seed(home, {
      "mods/orca-a/main.js": "old",
      "mods/other/main.js": "host",
      "layouts/orca.svg": "stale",
    });
    await fakeHerdrApp(bin, '#!/bin/sh\necho \'{"layout":"none"}\'\n');
    const result = await runCli("src/vite-plus/tasks/deploy/apply.ts", ["--delete"], {
      HERDR_APP_HOME: home,
      PATH: `${bin}:${process.env.PATH ?? ""}`,
    });
    assert.equal(result.code, 0);
    assert.match(result.stdout, /delete mods\/orca-a\//);
    assert.match(result.stdout, /delete layouts\/orca\.svg/);
    assert.match(result.stdout, /{"deleted":2}/);
    await assert.rejects(stat(join(home, "mods/orca-a")));
    assert.equal(await readFile(join(home, "mods/other/main.js"), "utf8"), "host");
  });
});

test("remove-live treats a missing host binary or failed status as unverifiable", async () => {
  await withTemp(async (dir) => {
    const home = join(dir, "home");
    const bin = join(dir, "bin");
    await mkdir(home, { recursive: true });
    const missing = await runCli("src/vite-plus/tasks/deploy/apply.ts", ["--delete", "--dry-run"], {
      HERDR_APP_HOME: home,
      PATH: `${join(dir, "empty-bin")}:${process.env.PATH ?? ""}`,
    });
    assert.equal(missing.code, 1);
    assert.match(missing.stderr, /BLOCKED could not verify the running window layout/);

    await fakeHerdrApp(bin, "#!/bin/sh\necho boom >&2\nexit 3\n");
    const failed = await runCli("src/vite-plus/tasks/deploy/apply.ts", ["--delete", "--dry-run"], {
      HERDR_APP_HOME: home,
      PATH: `${bin}:${process.env.PATH ?? ""}`,
    });
    assert.equal(failed.code, 1);
    assert.match(failed.stderr, /BLOCKED could not verify the running window layout/);
  });
});

test("apply requires an installed home and explains the missing mods folder", async () => {
  await withTemp(async (dir) => {
    const result = await runCli("src/vite-plus/tasks/deploy/apply.ts", [], {
      HERDR_APP_HOME: join(dir, "home"),
    });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /has no mods\/; set HERDR_APP_HOME/);
  });
});

test("apply copies the built delivery into an installed home", async () => {
  await withTemp(async (dir) => {
    const home = join(dir, "home");
    await mkdir(join(home, "mods"), { recursive: true });
    await writeFile(join(home, "settings.json"), "user settings");
    if (!existsSync(join(ROOT, "dist"))) {
      const missing = await runCli(
        "src/vite-plus/tasks/deploy/apply.ts",
        ["--profile", "production"],
        {
          HERDR_APP_HOME: home,
        },
      );
      assert.equal(missing.code, 1);
      return;
    }
    const result = await runCli(
      "src/vite-plus/tasks/deploy/apply.ts",
      ["--profile", "production"],
      {
        HERDR_APP_HOME: home,
      },
    );
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /^apply .*dist → /);
    assert.match(result.stdout, /keep   settings\.json/);
    assert.match(result.stdout, /"profile":"production"/);
    assert.equal(await readFile(join(home, "settings.json"), "utf8"), "user settings");
    assert.equal(
      await readFile(join(home, "keys.json"), "utf8"),
      await readFile(join(ROOT, "dist/keys.json"), "utf8"),
    );
  });
});

test("componentTreeBuildOptions collects marked sources and exported UI id literals", async () => {
  await withTemp(async (root) => {
    await seed(root, {
      "src/ui/alpha.ts": "export const a = 1;",
      "src/ui/nested/beta.tsx": "export const b = 2;",
      "src/ui/notes.md": "ignored",
      "src/vite-plus/inject/devtools/tools.mts": "export const c = 3;",
      "src/config/definitions/ui-ids/ids.ts": [
        'export const ALPHA_ID = "alpha";',
        'export const BETA_ID_PREFIX = "beta-";',
        "export const BROKEN = other;",
        "export const NUMBER = 1;",
        "export const { destructured } = source;",
        "export function helper() {}",
        "export { external };",
        "const NOT_EXPORTED = 'no';",
      ].join("\n"),
      "src/config/definitions/ui-ids/README.md": "ignored",
    });
    const options = componentTreeBuildOptions(root);
    assert.deepEqual(options, {
      sourceFiles: [
        "src/ui/alpha.ts",
        "src/ui/nested/beta.tsx",
        "src/vite-plus/inject/devtools/tools.mts",
      ],
      staticIds: ["alpha"],
      idPrefixes: ["beta-"],
    });
  });
});
