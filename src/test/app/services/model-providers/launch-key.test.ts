import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { MODEL_PROVIDER_LAUNCH_KEY__TTL_MINUTES } from "@/settings/system-settings/model-provider-policy";
import {
  launchArgv,
  stageLaunchKey,
  type LaunchKeyServices,
} from "@/app/apis/providers/model-provider";
import { writeProviderFile } from "@/app/storage/disk/provider-file";

const HOME = "/home";
const PROVIDERS = `${HOME}/model-providers.json`;
const KEY = "sk-stage-secret";

type FixtureOverrides = {
  code?: (command: string, args: string[]) => number;
  writeTextFile?: LaunchKeyServices["writeTextFile"];
};

function fixture(providers: unknown, overrides: FixtureOverrides = {}) {
  const calls: Array<[string, string[]]> = [];
  const writes: Array<[string, string, string | null]> = [];
  const services: LaunchKeyServices = {
    appHome: HOME,
    exec: async (command, args) => {
      calls.push([command, args]);
      return { code: overrides.code?.(command, args) ?? 0, stdout: "" };
    },
    readTextFile: async (path) => (path === PROVIDERS ? JSON.stringify(providers) : null),
    writeTextFile:
      overrides.writeTextFile ??
      (async (path, text, expected) => {
        writes.push([path, text, expected]);
        return null;
      }),
  };
  return { services, calls, writes };
}

const provider = { configPath: PROVIDERS, host: "http://127.0.0.1:8000/v1", id: "omlx" };
const records = { omlx: { host: provider.host, apiKey: KEY } };

it("stages a launch key file from the record and sweeps old files before creating it", async () => {
  const { services, calls, writes } = fixture(records);
  const path = await stageLaunchKey(services, provider);
  assert.match(path, /^\/home\/launch-keys\/.+\.key$/);
  assert.deepEqual(writes, [[path, KEY, null]]);
  assert.deepEqual(calls[0], ["mkdir", ["-p", `${HOME}/launch-keys`]]);
  assert.deepEqual(calls[1], ["chmod", ["700", `${HOME}/launch-keys`]]);
  assert.deepEqual(calls[2], [
    "find",
    [
      `${HOME}/launch-keys`,
      "-type",
      "f",
      "-mmin",
      `+${MODEL_PROVIDER_LAUNCH_KEY__TTL_MINUTES}`,
      "-delete",
    ],
  ]);
  assert.deepEqual(calls[3], ["chmod", ["600", path]]);
});

it("fails closed without writing when the id, host, or key does not match", async () => {
  for (const providers of [
    {},
    { omlx: { host: "http://127.0.0.1:9999/v1", apiKey: KEY } },
    { omlx: { host: provider.host, apiKey: "" } },
    { omlx: { host: provider.host } },
  ]) {
    const { services, writes } = fixture(providers);
    await assert.rejects(stageLaunchKey(services, provider), /not available for this launch/);
    assert.deepEqual(writes, []);
  }
});

it("removes the staged file when the write or its mode change fails", async () => {
  const failedWrite = fixture(records, {
    writeTextFile: async () => {
      throw new Error("stale");
    },
  });
  await assert.rejects(stageLaunchKey(failedWrite.services, provider));
  assert.deepEqual(failedWrite.calls.at(-1)?.[0], "rm");

  const failedMode = fixture(records, {
    code: (command, args) => (command === "chmod" && args[0] === "600" ? 1 : 0),
  });
  await assert.rejects(stageLaunchKey(failedMode.services, provider));
  assert.equal(failedMode.calls.at(-1)?.[0], "rm");
});

it("keeps the key out of the launch argv, which carries only the file path", () => {
  const argv = launchArgv(["codex"], { ...provider, configPath: `${HOME}/launch-keys/a.key` }, "m");
  assert.equal(argv[4], `${HOME}/launch-keys/a.key`);
  assert.equal(JSON.stringify(argv).includes(KEY), false);
});

it("writes the provider file with compare-and-set and secures its mode", async () => {
  const calls: Array<[string, string[]]> = [];
  const writes: Array<[string, string, string | null]> = [];
  const exec = async (command: string, args: string[]) => {
    calls.push([command, args]);
    return { code: 0, stdout: "" };
  };
  await writeProviderFile(
    { appHome: HOME, exec, writeTextFile: async (...args) => writes.push(args) },
    '{"omlx":{}}\n',
    '{"old":{}}\n',
  );
  assert.deepEqual(writes, [[PROVIDERS, '{"omlx":{}}\n', '{"old":{}}\n']]);
  assert.deepEqual(calls, [
    ["chmod", ["600", PROVIDERS]],
    ["chmod", ["600", PROVIDERS]],
  ]);

  await assert.rejects(
    writeProviderFile(
      {
        appHome: HOME,
        exec,
        writeTextFile: async () => {
          throw new Error("stale snapshot");
        },
      },
      "{}",
      "old",
    ),
    /changed or could not be installed/,
  );
});
