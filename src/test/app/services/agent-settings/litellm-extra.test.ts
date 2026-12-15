import assert from "node:assert/strict";
import { afterEach, test } from "vite-plus/test";
import {
  prepareLiteLLMRoute,
  quickstartSettings,
  readLiteLLMGatewayStatus,
  saveRemoteLiteLLMSettings,
  setLiteLLMGatewayMode,
  toggleLiteLLMGateway,
} from "@/app/apis/providers/litellm";
import {
  fakeLitellmHandlerHost,
  litellmBaseHandler,
  litellmCalls as calls,
  litellmFiles as files,
  litellmModels,
  litellmOk,
  litellmRejectingReads as rejectingReads,
  LITELLM_SETTINGS_PATH as SETTINGS,
  resetLitellmHarness,
  savedLitellmSettings,
  type LitellmHandler,
} from "@/test/support/litellm-harness";

const CLI = "/home/.local/bin/litellm-gateway";
const QUICKSTART_DIR = "/home/gateway";
const RUNNING_OUTPUT = [
  "LiteLLM is running",
  "Version: 1.2.3",
  "Admin UI: http://127.0.0.1:4000",
].join("\n");

function quickstartHost(overrides: Partial<Record<string, LitellmHandler>> = {}): void {
  fakeLitellmHandlerHost((command, args) => {
    if (command === "sh") return overrides.sh?.(command, args) ?? litellmOk(`${CLI}\n`);
    if (command === "test")
      return overrides.test?.(command, args) ?? (args[0] === "-x" ? litellmOk() : litellmOk());
    if (command === CLI || (command.startsWith("/") && args[0] === "status"))
      return overrides.status?.(command, args) ?? litellmOk(RUNNING_OUTPUT);
    if (command === "curl") return overrides.curl?.(command, args) ?? litellmModels("alpha");
    return litellmBaseHandler(command, args);
  });
  files.set(CLI, `export LITELLM_DIR='${QUICKSTART_DIR}'\n`);
  files.set(`${QUICKSTART_DIR}/.env`, "LITELLM_MASTER_KEY=sk-quick\nLITELLM_PORT=4000\n");
}

afterEach(() => resetLitellmHarness());

test("quickstartSettings needs a key and a numeric port", () => {
  assert.equal(quickstartSettings("LITELLM_PORT=4000"), null);
  assert.equal(quickstartSettings("LITELLM_MASTER_KEY=sk\nLITELLM_PORT=abc"), null);
  assert.deepEqual(quickstartSettings("LITELLM_MASTER_KEY=sk\nLITELLM_PORT=4001"), {
    host: "http://127.0.0.1:4001",
    apiKey: "sk",
    port: "4001",
  });
});

test("a failing directory permission stops the health check", async () => {
  savedLitellmSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost((command, args) => {
    if (command === "chmod" && args[0] === "700") return { code: 1 };
    return litellmBaseHandler(command, args);
  });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not prepare a private LiteLLM directory.");
});

test("a rejecting cleanup still lets the original failure surface", async () => {
  savedLitellmSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost((command, args) => {
    if (command === "chmod" && args[0] === "700") return { code: 1 };
    if (command === "rm") throw new Error("cleanup failed");
    return litellmBaseHandler(command, args);
  });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not prepare a private LiteLLM directory.");
});

test("settings that cannot be protected are refused", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  fakeLitellmHandlerHost((command, args) => {
    if (command === "chmod" && args[0] === "600") return { code: 1 };
    return litellmBaseHandler(command, args);
  });
  await assert.rejects(toggleLiteLLMGateway(false), /Could not protect the LiteLLM settings/);
});

test("settings that cannot be moved into place are refused", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  fakeLitellmHandlerHost((command, args) => {
    if (command === "mv") return { code: 1 };
    return litellmBaseHandler(command, args);
  });
  await assert.rejects(toggleLiteLLMGateway(false), /Could not save LiteLLM settings/);
});

test("a disabled quickstart mode is written without connection fields", async () => {
  savedLitellmSettings({
    enabled: false,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost(litellmBaseHandler);
  await setLiteLLMGatewayMode("quickstart");
  assert.deepEqual(JSON.parse(files.get(SETTINGS) ?? "{}"), {
    enabled: false,
    mode: "quickstart",
  });
});

test("a non-object model catalog is rejected", async () => {
  savedLitellmSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost(() => ({ code: 0, stdout: `5\n200` }));
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "LiteLLM returned an invalid model list.");
});

test("non-object catalog entries are skipped", async () => {
  savedLitellmSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost(() => ({
    code: 0,
    stdout: `${JSON.stringify({ data: [null, 3, { id: "alpha" }, {}] })}\n200`,
  }));
  const status = await readLiteLLMGatewayStatus();
  assert.deepEqual(status.remote, { healthy: true, models: ["alpha"] });
});

test("a failing CLI probe reports the gateway as not installed", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  fakeLitellmHandlerHost((command) => {
    if (command === "sh") throw new Error("no shell");
    return litellmBaseHandler(command, []);
  });
  const status = await readLiteLLMGatewayStatus();
  assert.deepEqual(status.quickstart, { installed: false, usable: false, running: false });
});

test("status output falls back to stderr and keeps the port only with an admin UI", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost({
    status: () => ({ code: 1, stdout: "", stderr: RUNNING_OUTPUT }),
  });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.quickstart?.installed, true);
  assert.equal(status.quickstart?.running, false);
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a running quickstart without an admin UI reports no port", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost({ status: () => ({ code: 0, stdout: "LiteLLM is running\nVersion: 1.2.3" }) });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.quickstart?.running, true);
  assert.equal(status.quickstart?.port, null);
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart CLI without a declared directory cannot resolve", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  files.set(CLI, "# no exported directory here\n");
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("an unreadable quickstart CLI script cannot resolve", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  rejectingReads.add(CLI);
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart without its env file cannot resolve", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost({ test: (_command, args) => (args[0] === "-f" ? { code: 1 } : litellmOk()) });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart env with a mismatched port cannot resolve", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  files.set(`${QUICKSTART_DIR}/.env`, "LITELLM_MASTER_KEY=sk-quick\nLITELLM_PORT=9999\n");
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart env without a key cannot resolve", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  files.set(`${QUICKSTART_DIR}/.env`, "LITELLM_PORT=4000\n");
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a running quickstart resolves its remote and bypasses the proxy", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.host, "http://127.0.0.1:4000");
  assert.equal(status.hasApiKey, true);
  assert.deepEqual(status.remote, { healthy: true, models: ["alpha"] });
  const curl = calls.find((call) => call.command === "curl");
  assert.ok(curl?.args.includes("--noproxy"));
  assert.ok(curl?.args.includes("http://127.0.0.1:4000/v1/models"));
});

test("a remote without a key asks for one", async () => {
  savedLitellmSettings({ enabled: true, mode: "remote", host: "https://litellm.test" });
  fakeLitellmHandlerHost(litellmBaseHandler);
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Enter a LiteLLM API key.");
  assert.equal(
    calls.some((call) => call.command === "curl"),
    false,
  );
});

test("a malformed remote host reports the connection error", async () => {
  savedLitellmSettings({ enabled: true, mode: "remote", host: "not a host", apiKey: "sk" });
  fakeLitellmHandlerHost(litellmBaseHandler);
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not connect to LiteLLM. Check the host and network.");
});

test("disabling the gateway persists the current mode", async () => {
  savedLitellmSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost(litellmBaseHandler);
  const result = await toggleLiteLLMGateway(false);
  assert.deepEqual(result, { enabled: false, mode: "remote" });
  assert.deepEqual(JSON.parse(files.get(SETTINGS) ?? "{}"), {
    enabled: false,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
});

test("enabling refuses an unhealthy server and an empty catalog", async () => {
  savedLitellmSettings({
    enabled: false,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost((command, args) =>
    command === "curl" ? { code: 7 } : litellmBaseHandler(command, args),
  );
  await assert.rejects(toggleLiteLLMGateway(true), /Could not connect to LiteLLM/);
  fakeLitellmHandlerHost((command, args) =>
    command === "curl" ? litellmModels() : litellmBaseHandler(command, args),
  );
  await assert.rejects(
    toggleLiteLLMGateway(true),
    /advertises no models; add one before enabling it/,
  );
  fakeLitellmHandlerHost(() => litellmModels("alpha"));
  assert.deepEqual(await toggleLiteLLMGateway(true), { enabled: true, mode: "remote" });
});

test("saving remote settings refuses an unhealthy server", async () => {
  savedLitellmSettings({ enabled: false, mode: "quickstart" });
  fakeLitellmHandlerHost((command, args) =>
    command === "curl" ? { code: 7 } : litellmBaseHandler(command, args),
  );
  await assert.rejects(
    saveRemoteLiteLLMSettings("https://litellm.test", "sk"),
    /Could not connect to LiteLLM/,
  );
});

test("preparing a route refuses an unhealthy server", async () => {
  savedLitellmSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost((command, args) =>
    command === "curl" ? { code: 7 } : litellmBaseHandler(command, args),
  );
  await assert.rejects(prepareLiteLLMRoute("openai"), /Could not connect to LiteLLM/);
});

test("a claude route keeps the bare host and the credentials file", async () => {
  savedLitellmSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk",
  });
  fakeLitellmHandlerHost((command, args) =>
    command === "curl" ? litellmModels("alpha") : litellmBaseHandler(command, args),
  );
  const route = await prepareLiteLLMRoute("claude");
  assert.deepEqual(route, {
    host: "https://litellm.test",
    configPath: "/home/litellm-gateway/credentials.json",
    id: "claude",
    models: ["alpha"],
  });
  assert.ok(files.has("/home/litellm-gateway/credentials.json"));
});

test("a quickstart route reuses the env file as its configuration", async () => {
  savedLitellmSettings({ enabled: true, mode: "quickstart" });
  quickstartHost();
  const route = await prepareLiteLLMRoute("openai");
  assert.deepEqual(route, {
    host: "http://127.0.0.1:4000/v1",
    configPath: `${QUICKSTART_DIR}/.env`,
    id: "openai",
    models: ["alpha"],
  });
  assert.equal(files.has("/home/litellm-gateway/credentials.json"), false);
});
