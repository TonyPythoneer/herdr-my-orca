import assert from "node:assert/strict";
import { afterEach, test } from "vite-plus/test";
import {
  readLiteLLMGatewayStatus,
  saveRemoteLiteLLMSettings,
  toggleLiteLLMGateway,
} from "../../../../src/services/agent-settings/litellm.ts";

type Exec = (command: string, args: string[]) => Promise<{ code: number; stdout?: string }>;
type Globals = typeof globalThis & {
  __herdrExec?: Exec;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
};
const globals = globalThis as Globals;
const calls: Array<{ command: string; args: string[] }> = [];

function fakeHost(handler: Exec): void {
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    return handler(command, args);
  };
}

afterEach(() => {
  calls.length = 0;
  delete globals.__herdrExec;
  delete globals.__herdrWriteTextFile;
});

test("the gateway status is parsed from the script output", async () => {
  fakeHost(async () => ({ code: 0, stdout: JSON.stringify({ enabled: true, mode: "remote" }) }));
  assert.deepEqual(await readLiteLLMGatewayStatus(), { enabled: true, mode: "remote" });
  assert.equal(calls[0].command, "python3");
  assert.deepEqual(calls[0].args.slice(1), ["/home", "status"]);
});

test("a failed status read is reported as an error", async () => {
  fakeHost(async () => ({ code: 1, stdout: "" }));
  await assert.rejects(readLiteLLMGatewayStatus(), /status/);
});

test("a toggle failure surfaces the gateway's own error text", async () => {
  fakeHost(async () => ({
    code: 1,
    stdout: JSON.stringify({ error: "Quickstart is not running." }),
  }));
  await assert.rejects(toggleLiteLLMGateway(true), /Quickstart is not running\./);
  assert.equal(calls[0].args.at(-1), "enable");
});

test("saving remote settings stages the key privately, checks it, and removes the staging directory", async () => {
  const dir = "/home/.litellm-settings.abc";
  const written: Array<[string, string]> = [];
  globals.__herdrWriteTextFile = async (path, text) => {
    written.push([path, text]);
    return null;
  };
  fakeHost(async (command, args) => {
    if (command === "mktemp") return { code: 0, stdout: `${dir}\n` };
    if (command === "python3")
      return { code: 0, stdout: JSON.stringify({ enabled: false, hasApiKey: true }) };
    return { code: 0, stdout: "" };
  });
  const status = await saveRemoteLiteLLMSettings("http://litellm.test", "sk-test");
  assert.deepEqual(status, { enabled: false, hasApiKey: true });
  assert.deepEqual(written, [
    [`${dir}/remote.json`, JSON.stringify({ host: "http://litellm.test", apiKey: "sk-test" })],
  ]);
  assert.deepEqual(calls.at(-1), { command: "rm", args: ["-rf", dir] });
});

test("a failed remote check still removes the staging directory", async () => {
  const dir = "/home/.litellm-settings.def";
  globals.__herdrWriteTextFile = async () => null;
  fakeHost(async (command) => {
    if (command === "mktemp") return { code: 0, stdout: dir };
    if (command === "python3")
      return { code: 1, stdout: JSON.stringify({ error: "Host refused." }) };
    return { code: 0, stdout: "" };
  });
  await assert.rejects(saveRemoteLiteLLMSettings("http://litellm.test", "bad"), /Host refused\./);
  assert.deepEqual(calls.at(-1), { command: "rm", args: ["-rf", dir] });
});
