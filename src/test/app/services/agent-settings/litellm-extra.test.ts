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

type Exec = (
  command: string,
  args: string[],
) => Promise<{ code: number; stdout: string; stderr: string }>;
type Handler = (
  command: string,
  args: string[],
) => { code: number; stdout?: string; stderr?: string };
type Globals = typeof globalThis & {
  __herdrExec?: Exec;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
};

const globals = globalThis as Globals;
const SETTINGS = "/home/model-gateway.json";
const calls: Array<{ command: string; args: string[] }> = [];
let files = new Map<string, string>();
let rejectingReads = new Set<string>();

const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });

const CLI = "/home/.local/bin/litellm-gateway";
const QUICKSTART_DIR = "/home/gateway";
const RUNNING_OUTPUT = [
  "LiteLLM is running",
  "Version: 1.2.3",
  "Admin UI: http://127.0.0.1:4000",
].join("\n");

function models(...ids: string[]) {
  return { code: 0, stdout: `${JSON.stringify({ data: ids.map((id) => ({ id })) })}\n200` };
}

function fakeHost(handler: Handler): void {
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    const result = handler(command, args);
    return { code: result.code, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
  };
  globals.__herdrReadTextFile = async (path) => {
    if (rejectingReads.has(path)) throw new Error("unreadable");
    return files.get(path) ?? null;
  };
  globals.__herdrWriteTextFile = async (path, text) => {
    files.set(path, text);
    return null;
  };
}

const baseHandler: Handler = (command, args) => {
  if (command === "mktemp") return ok("/home/.litellm-check.1\n");
  if (command === "mv") {
    files.set(args[1], files.get(args[0]) ?? "");
    files.delete(args[0]);
    return ok();
  }
  return ok();
};

function quickstartHost(overrides: Partial<Record<string, Handler>> = {}): void {
  fakeHost((command, args) => {
    if (command === "sh") return overrides.sh?.(command, args) ?? ok(`${CLI}\n`);
    if (command === "test")
      return overrides.test?.(command, args) ?? (args[0] === "-x" ? ok() : ok());
    if (command === CLI || (command.startsWith("/") && args[0] === "status"))
      return overrides.status?.(command, args) ?? ok(RUNNING_OUTPUT);
    if (command === "curl") return overrides.curl?.(command, args) ?? models("alpha");
    return baseHandler(command, args);
  });
  files.set(CLI, `export LITELLM_DIR='${QUICKSTART_DIR}'\n`);
  files.set(`${QUICKSTART_DIR}/.env`, "LITELLM_MASTER_KEY=sk-quick\nLITELLM_PORT=4000\n");
}

function savedSettings(value: unknown): void {
  files = new Map([[SETTINGS, JSON.stringify(value)]]);
}

afterEach(() => {
  calls.length = 0;
  files = new Map();
  rejectingReads = new Set();
  delete globals.__herdrExec;
  delete globals.__herdrReadTextFile;
  delete globals.__herdrWriteTextFile;
});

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
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost((command, args) => {
    if (command === "chmod" && args[0] === "700") return { code: 1 };
    return baseHandler(command, args);
  });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not prepare a private LiteLLM directory.");
});

test("a rejecting cleanup still lets the original failure surface", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost((command, args) => {
    if (command === "chmod" && args[0] === "700") return { code: 1 };
    if (command === "rm") throw new Error("cleanup failed");
    return baseHandler(command, args);
  });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not prepare a private LiteLLM directory.");
});

test("settings that cannot be protected are refused", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  fakeHost((command, args) => {
    if (command === "chmod" && args[0] === "600") return { code: 1 };
    return baseHandler(command, args);
  });
  await assert.rejects(toggleLiteLLMGateway(false), /Could not protect the LiteLLM settings/);
});

test("settings that cannot be moved into place are refused", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  fakeHost((command, args) => {
    if (command === "mv") return { code: 1 };
    return baseHandler(command, args);
  });
  await assert.rejects(toggleLiteLLMGateway(false), /Could not save LiteLLM settings/);
});

test("a disabled quickstart mode is written without connection fields", async () => {
  savedSettings({ enabled: false, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost(baseHandler);
  await setLiteLLMGatewayMode("quickstart");
  assert.deepEqual(JSON.parse(files.get(SETTINGS) ?? "{}"), {
    enabled: false,
    mode: "quickstart",
  });
});

test("a non-object model catalog is rejected", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost(() => ({ code: 0, stdout: `5\n200` }));
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "LiteLLM returned an invalid model list.");
});

test("non-object catalog entries are skipped", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost(() => ({
    code: 0,
    stdout: `${JSON.stringify({ data: [null, 3, { id: "alpha" }, {}] })}\n200`,
  }));
  const status = await readLiteLLMGatewayStatus();
  assert.deepEqual(status.remote, { healthy: true, models: ["alpha"] });
});

test("a failing CLI probe reports the gateway as not installed", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  fakeHost((command) => {
    if (command === "sh") throw new Error("no shell");
    return baseHandler(command, []);
  });
  const status = await readLiteLLMGatewayStatus();
  assert.deepEqual(status.quickstart, { installed: false, usable: false, running: false });
});

test("status output falls back to stderr and keeps the port only with an admin UI", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  quickstartHost({
    status: () => ({ code: 1, stdout: "", stderr: RUNNING_OUTPUT }),
  });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.quickstart?.installed, true);
  assert.equal(status.quickstart?.running, false);
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a running quickstart without an admin UI reports no port", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  quickstartHost({ status: () => ({ code: 0, stdout: "LiteLLM is running\nVersion: 1.2.3" }) });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.quickstart?.running, true);
  assert.equal(status.quickstart?.port, null);
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart CLI without a declared directory cannot resolve", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  files.set(CLI, "# no exported directory here\n");
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("an unreadable quickstart CLI script cannot resolve", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  rejectingReads.add(CLI);
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart without its env file cannot resolve", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  quickstartHost({ test: (_command, args) => (args[0] === "-f" ? { code: 1 } : ok()) });
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart env with a mismatched port cannot resolve", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  files.set(`${QUICKSTART_DIR}/.env`, "LITELLM_MASTER_KEY=sk-quick\nLITELLM_PORT=9999\n");
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a quickstart env without a key cannot resolve", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  quickstartHost();
  files.set(`${QUICKSTART_DIR}/.env`, "LITELLM_PORT=4000\n");
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Start the LiteLLM quickstart on this Mac first.");
});

test("a running quickstart resolves its remote and bypasses the proxy", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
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
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test" });
  fakeHost(baseHandler);
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Enter a LiteLLM API key.");
  assert.equal(
    calls.some((call) => call.command === "curl"),
    false,
  );
});

test("a malformed remote host reports the connection error", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "not a host", apiKey: "sk" });
  fakeHost(baseHandler);
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not connect to LiteLLM. Check the host and network.");
});

test("disabling the gateway persists the current mode", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost(baseHandler);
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
  savedSettings({ enabled: false, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost((command, args) => (command === "curl" ? { code: 7 } : baseHandler(command, args)));
  await assert.rejects(toggleLiteLLMGateway(true), /Could not connect to LiteLLM/);
  fakeHost((command, args) => (command === "curl" ? models() : baseHandler(command, args)));
  await assert.rejects(
    toggleLiteLLMGateway(true),
    /advertises no models; add one before enabling it/,
  );
  fakeHost(() => models("alpha"));
  assert.deepEqual(await toggleLiteLLMGateway(true), { enabled: true, mode: "remote" });
});

test("saving remote settings refuses an unhealthy server", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  fakeHost((command, args) => (command === "curl" ? { code: 7 } : baseHandler(command, args)));
  await assert.rejects(
    saveRemoteLiteLLMSettings("https://litellm.test", "sk"),
    /Could not connect to LiteLLM/,
  );
});

test("preparing a route refuses an unhealthy server", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost((command, args) => (command === "curl" ? { code: 7 } : baseHandler(command, args)));
  await assert.rejects(prepareLiteLLMRoute("openai"), /Could not connect to LiteLLM/);
});

test("a claude route keeps the bare host and the credentials file", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "sk" });
  fakeHost((command, args) => (command === "curl" ? models("alpha") : baseHandler(command, args)));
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
  savedSettings({ enabled: true, mode: "quickstart" });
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
