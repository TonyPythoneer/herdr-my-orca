import assert from "node:assert/strict";
import { afterEach, test } from "vite-plus/test";
import {
  downloadProviderIcon,
  resolveProviderIconUrl,
} from "../../../../src/services/agent-settings/provider-icon.ts";

type Exec = (command: string, args: string[]) => Promise<{ code: number; stdout?: string }>;
const globals = globalThis as typeof globalThis & { __herdrExec?: Exec };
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
});

test("a GitHub link takes the owner avatar from the page HTML", async () => {
  const html =
    '<img data-component="Avatar" data-testid="github-avatar" src="https://avatars.example/u/1.png">';
  fakeHost(async () => ({ code: 0, stdout: html }));
  const resolved = await resolveProviderIconUrl({
    link: "https://github.com/owner/repo",
    iconUrl: "https://fallback.example/icon.png",
  });
  assert.equal(resolved, "https://avatars.example/u/1.png");
  assert.equal(calls[0].command, "curl");
});

test("an icon that is not a 200 image is discarded and its partial file removed", async () => {
  fakeHost(async (command) => {
    if (command === "curl") return { code: 0, stdout: "\n404" };
    if (command === "xxd") return { code: 0, stdout: "89504e47" };
    return { code: 0, stdout: "" };
  });
  assert.equal(await downloadProviderIcon("https://example.com/icon.png"), null);
  assert.equal(calls.at(-1)?.command, "rm");
  assert.ok(!calls.some((call) => call.command === "mv"));
});

test("a PNG icon is moved into the provider icon directory", async () => {
  fakeHost(async (command) => {
    if (command === "curl") return { code: 0, stdout: "\n200" };
    if (command === "xxd") return { code: 0, stdout: "89504e470d0a1a0a" };
    return { code: 0, stdout: "" };
  });
  const path = await downloadProviderIcon("https://example.com/icon.png");
  assert.match(path ?? "", /^\/home\/provider-icons\/icon-.+\.png$/);
  const move = calls.find((call) => call.command === "mv");
  assert.ok(move);
  assert.equal(move.args[2], path);
});
