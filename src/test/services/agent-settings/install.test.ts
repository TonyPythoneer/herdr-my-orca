import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  NPM_INSTALLS,
  activeSessions,
  installMethodFor,
  runNpmUninstall,
  uninstallCommand,
} from "../../../../src/services/agent-settings/install.ts";

test("npm methods are allowlisted and build argv, never a shell string", () => {
  assert.deepEqual(installMethodFor("claude"), {
    kind: "npm",
    package: "@anthropic-ai/claude-code",
  });
  assert.deepEqual(uninstallCommand(installMethodFor("claude")), {
    executable: "npm",
    args: ["uninstall", "-g", "@anthropic-ai/claude-code"],
  });
  assert.equal(installMethodFor("cursor"), null);
  assert.equal(uninstallCommand({ kind: "npm", package: "bad; rm -rf /" }), null);
  for (const pkg of Object.values(NPM_INSTALLS)) {
    assert.match(pkg, /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/);
  }
});

test("active sessions are found by program key and by a custom executable", () => {
  const terminals = [
    { address: "t1", state: "live", program: { key: "claude" } },
    { address: "t2", state: "live", program: { key: "shell" }, argv: ["/custom/claude", "--flag"] },
    { address: "t3", state: "live", program: { key: "shell" }, argv: ["claude", "prompt"] },
    { address: "t4", state: "closed", program: { key: "claude" } },
  ];
  assert.deepEqual(
    activeSessions(terminals, "claude", ["claude"]).map((t) => t.address),
    ["t1", "t2", "t3"],
  );
  assert.deepEqual(activeSessions(terminals, "codex", ["codex"]), []);
});

test("npm uninstall runs the allowlisted command through the host exec", async () => {
  const globals = globalThis as typeof globalThis & {
    __herdrExec?: (command: string, args: string[], options?: unknown) => Promise<unknown>;
  };
  const calls: Array<{ command: string; args: string[] }> = [];
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    return { code: 0, stdout: "" };
  };
  try {
    const command = uninstallCommand({ kind: "npm", package: "@openai/codex" });
    assert.ok(command);
    await runNpmUninstall("/opt/homebrew/bin/npm", command);
  } finally {
    delete globals.__herdrExec;
  }
  assert.deepEqual(calls, [
    { command: "/opt/homebrew/bin/npm", args: ["uninstall", "-g", "@openai/codex"] },
  ]);
});
