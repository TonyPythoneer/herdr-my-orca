import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";

const host = vi.hoisted(() => ({
  calls: [] as { command: string; args: string[] }[],
  run: (_command: string, _args: string[]) => ({ code: 0, stdout: "", stderr: "" }),
}));
vi.mock("herdr", () => ({
  exec: (command: string, args: string[]) => {
    host.calls.push({ command, args });
    return Promise.resolve(host.run(command, args));
  },
}));

import { appProcessId } from "../../../../src/services/process-identity/app-process-id.js";

test.for([
  ["the Orca app", "/Applications/Orca.app/Contents/MacOS/Orca", 123],
  ["the Herdr app", "/Applications/Herdr.app/Contents/MacOS/Herdr", 123],
  ["the Herdr daemon", "herdr-core", 123],
  ["the generic Herdr CLI", "/Users/me/.local/bin/herdr", null],
])("appProcessId resolves %s", async ([, comm, expected]) => {
  host.calls.length = 0;
  host.run = (command) =>
    command === "sh"
      ? { code: 0, stdout: "123\n", stderr: "" }
      : { code: 0, stdout: `${comm}\n`, stderr: "" };
  assert.equal(await appProcessId(), expected);
  assert.deepEqual(host.calls, [
    { command: "sh", args: ["-c", "echo $PPID"] },
    { command: "ps", args: ["-o", "comm=", "-p", "123"] },
  ]);
});

test("appProcessId rejects malformed PIDs, other processes, and command failures", async () => {
  host.run = (command) =>
    command === "sh"
      ? { code: 0, stdout: "nope", stderr: "" }
      : { code: 0, stdout: "Terminal", stderr: "" };
  assert.equal(await appProcessId(), null);
  host.run = (command) =>
    command === "sh"
      ? { code: 0, stdout: "123", stderr: "" }
      : { code: 0, stdout: "Terminal", stderr: "" };
  assert.equal(await appProcessId(), null);
  host.run = () => ({ code: 1, stdout: "", stderr: "failed" });
  assert.equal(await appProcessId(), null);
});
