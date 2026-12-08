import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  checkArgs,
  commandCheckScript,
  commandPathsAndRealsOf,
  commandPathsOf,
  commandPathsScript,
  commandPathScript,
  isFish,
  loginShellPath,
  npmInstallStatus,
  npmManaged,
  parseCommandCheck,
  parseCommandPaths,
  parseCommandPath,
  parseCommandReals,
  realPathOf,
  resolveLinkTarget,
} from "@/stores/agent/install-status";

type FakeExec = (
  command: string,
  args: string[],
) => Promise<{ code: number; stdout?: string; stderr?: string }>;
const globals = globalThis as typeof globalThis & { __herdrExec?: FakeExec };

async function withExec(fake: FakeExec, run: () => Promise<void>): Promise<void> {
  const previous = globals.__herdrExec;
  globals.__herdrExec = fake;
  try {
    await run();
  } finally {
    globals.__herdrExec = previous;
  }
}

test("command path probing keeps the command out of the script and survives shell banners", () => {
  assert.deepEqual(commandPathScript("/bin/zsh"), 'command -v -- "$1"');
  assert.deepEqual(commandPathScript("/opt/fish"), "command -v -- $argv[1]");
  assert.equal(parseCommandPath("banner\n/opt/homebrew/bin/claude\n"), "/opt/homebrew/bin/claude");
  assert.equal(parseCommandPath("not found"), null);
});

test("one shell answers several command paths in call order", () => {
  assert.deepEqual(parseCommandPaths("HERDRAM:/opt/a\nHERDRAM:\nHERDRAM:/opt/b\n", 3), [
    "/opt/a",
    null,
    "/opt/b",
  ]);
  assert.throws(() => parseCommandPaths("HERDRAM:/opt/a\n", 2), /answered 1 of 2/);
  assert.match(commandPathsScript("/bin/zsh"), /"\$@"/);
  assert.match(commandPathsScript("/opt/fish/bin/fish"), /\$argv/);
});

test("the fresh check script passes commands as arguments, never as code", () => {
  const script = commandCheckScript("/bin/zsh");
  assert.match(script, /"\$@"/);
  assert.doesNotMatch(script, /echo/);
  assert.match(commandCheckScript("/opt/fish/bin/fish"), /\$argv/);
});

test("fresh check output ignores login-shell noise and demands every answer", () => {
  assert.deepEqual(parseCommandCheck("Welcome!\nHERDRAM:1\nnoise\nHERDRAM:0\n", 2), [true, false]);
  assert.throws(() => parseCommandCheck("HERDRAM:1\n", 2), /answered 1 of 2/);
});

test("npm-managed executables are recognized by their real path under npm's root", () => {
  const root = "/opt/homebrew/lib/node_modules";
  assert.equal(
    npmManaged(
      "/opt/homebrew/bin/claude",
      "/opt/homebrew/lib/node_modules/@anthropic-ai/claude-code/cli.js",
      root,
      "@anthropic-ai/claude-code",
    ),
    true,
  );
  assert.equal(
    npmManaged(
      "/Users/me/.local/bin/claude",
      "/Users/me/.local/bin/claude",
      root,
      "@anthropic-ai/claude-code",
    ),
    false,
  );
  assert.equal(
    npmManaged(
      "/opt/homebrew/bin/foo",
      "/opt/homebrew/lib/node_modules/other/cli.js",
      root,
      "@anthropic-ai/claude-code",
    ),
    false,
  );
  assert.equal(
    npmManaged(
      "/opt/homebrew/bin/foo",
      "/opt/homebrew/lib/node_modules-other/foo",
      root,
      "@anthropic-ai/claude-code",
    ),
    false,
  );
});

test("a relative readlink target resolves to the npm package path", () => {
  assert.equal(
    resolveLinkTarget(
      "/opt/homebrew/bin/claude",
      "../lib/node_modules/@anthropic-ai/claude-code/cli.js",
    ),
    "/opt/homebrew/lib/node_modules/@anthropic-ai/claude-code/cli.js",
  );
  assert.equal(
    resolveLinkTarget("/opt/homebrew/bin/claude", "/usr/local/bin/claude"),
    "/usr/local/bin/claude",
  );
  assert.equal(resolveLinkTarget("/opt/homebrew/bin/claude", ""), null);
});

test("fish gets no extra $0 argument and POSIX keeps its placeholder", () => {
  assert.deepEqual(checkArgs("/bin/zsh", "SCRIPT", ["claude", "qodercli"]), [
    "-lic",
    "SCRIPT",
    "herdr-agent-manager",
    "claude",
    "qodercli",
  ]);
  assert.deepEqual(checkArgs("/opt/fish", "SCRIPT", ["claude"]), ["-lic", "SCRIPT", "claude"]);
  assert.deepEqual(checkArgs("/bin/bash", "SCRIPT", ["claude"], false), [
    "-lc",
    "SCRIPT",
    "herdr-agent-manager",
    "claude",
  ]);
});

test("login shell falls back to /bin/sh when the probe fails or is not absolute", async () => {
  await withExec(
    async () => ({ code: 0, stdout: "/opt/fish/bin/fish\n" }),
    async () => {
      assert.equal(await loginShellPath(), "/opt/fish/bin/fish");
    },
  );
  await withExec(
    async () => ({ code: 0, stdout: "fish\n" }),
    async () => {
      assert.equal(await loginShellPath(), "/bin/sh");
    },
  );
  await withExec(
    async () => {
      throw new Error("timeout");
    },
    async () => {
      assert.equal(await loginShellPath(), "/bin/sh");
    },
  );
});

test("npm install status is managed only when the executable resolves under npm's global root", async () => {
  const realCodex = "/opt/homebrew/lib/node_modules/@openai/codex/bin/codex.js";
  await withExec(
    async (command, args) => {
      if (command === "/bin/zsh" && args.includes("codex") && args.includes("npm"))
        return {
          code: 0,
          stdout: "HERDRAM:/opt/homebrew/bin/codex\nHERDRAM:/opt/homebrew/bin/npm\n",
        };
      if (command === "/opt/homebrew/bin/npm")
        return { code: 0, stdout: "/opt/homebrew/lib/node_modules\n" };
      if (command === "realpath" && args[0] === "/opt/homebrew/bin/codex")
        return { code: 0, stdout: `${realCodex}\n` };
      if (command === "realpath" && args[0] === "/opt/homebrew/lib/node_modules")
        return { code: 0, stdout: "/opt/homebrew/lib/node_modules\n" };
      return { code: 1 };
    },
    async () => {
      const status = await npmInstallStatus({ key: "codex", run: ["codex"] }, "/bin/zsh", null);
      assert.deepEqual(status, {
        method: { kind: "npm", package: "@openai/codex" },
        managed: true,
        path: "/opt/homebrew/bin/codex",
        npm: "/opt/homebrew/bin/npm",
        root: "/opt/homebrew/lib/node_modules",
        real: realCodex,
      });
    },
  );
});

test.for([
  { cache: "default", checks: 3, expectedProbes: 1, expectedRoot: "/initial" },
  { cache: "bypass", checks: 3, expectedProbes: 3, expectedRoot: "/updated" },
] as const)(
  "npm global root status uses the $cache cache policy",
  async ({ cache, checks, expectedProbes, expectedRoot }) => {
    const npm = `/opt/homebrew/bin/npm-${cache}`;
    let probes = 0;
    await withExec(
      async (command, args) => {
        if (command === "/bin/zsh" && args.includes("codex") && args.includes("npm"))
          return { code: 0, stdout: `HERDRAM:/opt/homebrew/bin/codex\nHERDRAM:${npm}\n` };
        if (command === npm) {
          probes += 1;
          return { code: 0, stdout: probes === 1 ? "/initial\n" : "/updated\n" };
        }
        if (command === "realpath") return { code: 0, stdout: `${args[0]}\n` };
        return { code: 1 };
      },
      async () => {
        const row = { key: "codex", run: ["codex"] };
        assert.equal((await npmInstallStatus(row, "/bin/zsh", null)).root, "/initial");
        for (let index = 1; index < checks; index++) {
          const status = await npmInstallStatus(row, "/bin/zsh", null, {
            npmRootCache: cache,
          });
          assert.equal(status.root, expectedRoot);
        }
      },
    );
    assert.equal(probes, expectedProbes);
  },
);

test("an agent with no npm method never probes the shell", async () => {
  let calls = 0;
  await withExec(
    async () => {
      calls += 1;
      return { code: 0, stdout: "" };
    },
    async () => {
      assert.deepEqual(
        await npmInstallStatus({ key: "custom", run: ["custom"] }, "/bin/zsh", null),
        {
          method: null,
          managed: false,
        },
      );
    },
  );
  assert.equal(calls, 0);
});

test("an unresolved executable or npm leaves the install unmanaged", async () => {
  await withExec(
    async (command) =>
      command === "/bin/zsh" ? { code: 0, stdout: "HERDRAM:\nHERDRAM:/bin/npm\n" } : { code: 1 },
    async () => {
      assert.deepEqual(await npmInstallStatus({ key: "codex", run: ["codex"] }, "/bin/zsh", null), {
        method: { kind: "npm", package: "@openai/codex" },
        path: null,
        managed: false,
      });
    },
  );
  await withExec(
    async (command) =>
      command === "/bin/zsh" ? { code: 0, stdout: "HERDRAM:/bin/codex\nHERDRAM:\n" } : { code: 1 },
    async () => {
      assert.deepEqual(await npmInstallStatus({ key: "codex", run: ["codex"] }, "/bin/zsh", null), {
        method: { kind: "npm", package: "@openai/codex" },
        path: "/bin/codex",
        managed: false,
      });
    },
  );
});

test("path probes answer null when the shell fails or throws", async () => {
  await withExec(
    async () => ({ code: 1 }),
    async () => {
      assert.deepEqual(await commandPathsAndRealsOf(["a"], "/bin/zsh"), [null]);
      assert.deepEqual(await commandPathsOf(["a"], "/bin/zsh"), [null]);
    },
  );
  await withExec(
    async () => {
      throw new Error("no shell");
    },
    async () => {
      assert.deepEqual(await commandPathsAndRealsOf(["a", "b"], "/bin/zsh"), [null, null]);
      assert.deepEqual(await commandPathsOf(["a"], "/bin/zsh"), [null]);
    },
  );
});

test("path probes pair each command with the real path the shell reported", async () => {
  await withExec(
    async () => ({ code: 0, stdout: "HERDRAM:/a\nHERDRAMR:/real/a\nHERDRAM:/b\n" }),
    async () => {
      assert.deepEqual(await commandPathsAndRealsOf(["a", "b"], "/bin/zsh"), [
        { path: "/a", real: "/real/a" },
        { path: "/b", real: "" },
      ]);
      assert.deepEqual(await commandPathsOf(["a", "b"], "/bin/zsh"), ["/a", "/b"]);
    },
  );
  assert.deepEqual(parseCommandReals("HERDRAMR: /x \nHERDRAM:/y\nbanner"), ["/x"]);
});

test("real paths are only probed for absolute targets", async () => {
  await withExec(
    async () => ({ code: 1 }),
    async () => {
      assert.equal(await realPathOf(null), null);
      assert.equal(await realPathOf("relative/bin"), null);
      assert.equal(await realPathOf("/bin/x"), null);
    },
  );
  await withExec(
    async (command, args) =>
      command === "realpath" && args[0] === "/bin/x"
        ? { code: 0, stdout: "/opt/x\n" }
        : { code: 1 },
    async () => {
      assert.equal(await realPathOf("/bin/x"), "/opt/x");
    },
  );
});

test("a shell without answers counts as not fish and not checked", () => {
  assert.equal(isFish(null), false);
  assert.equal(isFish(undefined), false);
  assert.deepEqual(parseCommandCheck(undefined as never, 0), []);
});

test("an npm-managed check needs a package name", () => {
  assert.equal(npmManaged("/bin/x", null, "/root", null), false);
  assert.equal(npmManaged("/bin/x", null, "/root", ""), false);
  assert.equal(npmManaged("/bin/x", "/root/pkg/x", "/root/", "pkg"), true);
});

test("a broken programs file is reported while resolving the executable", async () => {
  await assert.rejects(
    npmInstallStatus({ key: "codex", run: ["codex"] }, "/bin/zsh", "5"),
    /JSON object/,
  );
});

test("a failing global npm root leaves the install unmanaged", async () => {
  await withExec(
    async (command, args) => {
      if (command === "/bin/zsh")
        return { code: 0, stdout: "HERDRAM:/bin/codex\nHERDRAM:/bin/npm\n" };
      if (command === "realpath") return { code: 0, stdout: `${args[0]}\n` };
      return { code: 1 };
    },
    async () => {
      const status = await npmInstallStatus({ key: "codex", run: ["codex"] }, "/bin/zsh", null, {
        npmRootCache: "bypass",
      });
      assert.equal(status.managed, false);
    },
  );
});
