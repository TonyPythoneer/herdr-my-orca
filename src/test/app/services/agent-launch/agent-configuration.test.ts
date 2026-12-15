import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  parseSavedAgentSettings,
  readGatewayEnabledFlag,
  rememberModelVariant,
  rememberSelectedProviderModel,
  resolveLaunchProvider,
  saveSettingsMutation,
  settingsFilePath,
} from "@/app/services/agent/agent-configuration";
import { PROVIDER_FILE } from "@/app/storage/disk/provider-file";

const env = vi.hoisted(() => ({
  files: new Map<string, string>(),
  writes: [] as { path: string; text: string; expected: string | null | undefined }[],
  failWrite: false,
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  appHome: () => "/home",
  home: () => "/home",
  exec: async () => ({ code: 0, stdout: "/home/.provider-write.stage", stderr: "" }),
  readTextFile: async (path: string) => {
    const text = env.files.get(path);
    if (text === undefined) throw new Error("missing file");
    return text;
  },
  writeTextFile: async (path: string, text: string, expected?: string | null) => {
    env.writes.push({ path, text, expected });
    if (env.failWrite) throw new Error("disk full");
    env.files.set(path, text);
  },
}));

const SETTINGS = settingsFilePath();

beforeEach(() => {
  env.files.clear();
  env.writes.length = 0;
  env.failWrite = false;
});

test("a scoped save merges the mutation and reports the written text", async () => {
  env.files.set(SETTINGS, JSON.stringify({ claude: { model: "old" } }));
  const outcome = await saveSettingsMutation({
    scoped: true,
    snapshot: JSON.stringify({ claude: { model: "old" } }),
    agentKey: "claude",
    mutate: (all) => {
      all.claude = { model: "new" };
    },
  });
  assert.equal(outcome.saved, true);
  assert.equal(
    env.files.get(SETTINGS),
    JSON.stringify({ claude: { model: "new" } }, null, 2) + "\n",
  );
  assert.equal(env.writes.length, 1);
});

test("a scoped save stops before writing when the agent changed on disk", async () => {
  env.files.set(SETTINGS, JSON.stringify({ claude: { model: "other" } }));
  const outcome = await saveSettingsMutation({
    scoped: true,
    snapshot: JSON.stringify({ claude: { model: "mine" } }),
    agentKey: "claude",
    mutate: () => {},
  });
  assert.equal(outcome.saved, false);
  assert.match(outcome.saved ? "" : (outcome.error ?? ""), /changed on disk/);
  assert.equal(env.writes.length, 0);
});

test("an unscoped save writes without a conflict check and keeps quiet on write failure", async () => {
  env.failWrite = true;
  const outcome = await saveSettingsMutation({
    scoped: false,
    snapshot: "{}",
    agentKey: "claude",
    mutate: (all) => {
      all.gateway = true;
    },
  });
  assert.deepEqual(outcome, { saved: false, error: null });
  assert.equal(env.writes[0].expected, "{}");
});

test("a scoped write failure is reported with its message", async () => {
  env.files.set(SETTINGS, "{}");
  env.failWrite = true;
  const outcome = await saveSettingsMutation({
    scoped: true,
    snapshot: "{}",
    agentKey: "claude",
    mutate: () => {},
  });
  assert.deepEqual(outcome, { saved: false, error: "disk full" });
});

test("a non-object settings file is refused before any write", async () => {
  env.files.set(SETTINGS, "[]");
  const outcome = await saveSettingsMutation({
    scoped: true,
    snapshot: "{}",
    agentKey: "claude",
    mutate: () => {},
  });
  assert.deepEqual(outcome, { saved: false, error: "Invalid agent-config.json" });
  assert.equal(env.writes.length, 0);
});

test("remembering a model stages only a known provider with the new selection", async () => {
  const providers = JSON.stringify({
    acme: { host: "a.test", selectedModel: { codex: "old" } },
  });
  env.files.set(`/home/${PROVIDER_FILE}`, providers);
  await rememberSelectedProviderModel("unknown", "codex", "m1");
  assert.equal(env.writes.length, 0);
  await rememberSelectedProviderModel("acme", "claude", "m2");
  const staged = env.writes.find((write) => write.text.includes("m2"));
  assert.ok(staged);
  assert.deepEqual(JSON.parse(staged.text).acme.selectedModel, {
    codex: "old",
    claude: "m2",
  });
});

test("a launch provider resolves only when the record exists and its host is valid", async () => {
  env.files.set(
    `/home/${PROVIDER_FILE}`,
    JSON.stringify({ acme: { host: "https://a.test" }, broken: { host: "" } }),
  );
  const found = await resolveLaunchProvider("acme");
  assert.ok(found);
  assert.equal(found.provider.id, "acme");
  assert.equal(found.provider.configPath, `/home/${PROVIDER_FILE}`);
  assert.equal(await resolveLaunchProvider("missing"), null);
  assert.equal(await resolveLaunchProvider("broken"), null);
});

test("the gateway flag follows the LiteLLM settings parser, including retired local mode", async () => {
  env.files.set("/home/model-gateway.json", '{"enabled":true,"mode":"remote"}');
  assert.equal(await readGatewayEnabledFlag(), true);
  env.files.set("/home/model-gateway.json", '{"enabled":true,"mode":"local"}');
  assert.equal(await readGatewayEnabledFlag(), false);
  env.files.set("/home/model-gateway.json", "{nope");
  assert.equal(await readGatewayEnabledFlag(), false);
  env.files.delete("/home/model-gateway.json");
  assert.equal(await readGatewayEnabledFlag(), false);
});

test("rememberModelVariant sets the model's effort and keeps other keys and models unchanged", async () => {
  const variantFile = "/home/.local/state/opencode/model.json";
  const original = JSON.stringify({ variant: { other: "low", model: "old" }, otherKey: "keep" });
  env.files.set(variantFile, original);
  await rememberModelVariant("model", "high");
  const written = env.writes.find((w) => w.path === variantFile);
  assert.ok(written);
  assert.equal(
    written.text,
    JSON.stringify({ variant: { other: "low", model: "high" }, otherKey: "keep" }, null, 2) + "\n",
  );
  assert.equal(written.expected, original);
});

test("rememberModelVariant with empty effort removes the model's entry", async () => {
  const variantFile = "/home/.local/state/opencode/model.json";
  env.files.set(variantFile, JSON.stringify({ variant: { model: "high", other: "low" } }));
  await rememberModelVariant("model", "");
  const written = env.writes.find((w) => w.path === variantFile);
  assert.ok(written);
  assert.equal(written.text, JSON.stringify({ variant: { other: "low" } }, null, 2) + "\n");
});

test("rememberModelVariant with invalid JSON writes nothing", async () => {
  const variantFile = "/home/.local/state/opencode/model.json";
  env.files.set(variantFile, "{invalid json");
  await rememberModelVariant("model", "high");
  assert.equal(env.writes.filter((w) => w.path === variantFile).length, 0);
});

test("rememberModelVariant with missing file creates it with the variant object", async () => {
  const variantFile = "/home/.local/state/opencode/model.json";
  await rememberModelVariant("claude", "high");
  const written = env.writes.find((w) => w.path === variantFile);
  assert.ok(written);
  assert.equal(written.text, JSON.stringify({ variant: { claude: "high" } }, null, 2) + "\n");
});

test("parseSavedAgentSettings reads one agent and defaults missing input", () => {
  const snapshot = JSON.stringify({ claude: { model: "m" }, codex: { effort: "high" } });
  assert.deepEqual(parseSavedAgentSettings(snapshot, "claude").saved, { model: "m" });
  assert.deepEqual(parseSavedAgentSettings(snapshot, "absent").saved, {});
  assert.deepEqual(parseSavedAgentSettings(null, "claude"), { all: {}, saved: {} });
  assert.throws(() => parseSavedAgentSettings("{", "claude"));
});
