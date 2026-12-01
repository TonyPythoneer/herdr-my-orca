import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  checkArgs,
  commandCheckScript,
  commandPathScript,
  loginShellPath,
  npmInstallStatus,
  npmManaged,
  parseCommandCheck,
  parseCommandPath,
  resolveLinkTarget,
} from "../../../../src/services/agent-settings/install-status.ts";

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
      if (command === "/bin/zsh" && args.at(-1) === "codex")
        return { code: 0, stdout: "/opt/homebrew/bin/codex\n" };
      if (command === "/bin/zsh" && args.at(-1) === "npm")
        return { code: 0, stdout: "/opt/homebrew/bin/npm\n" };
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
