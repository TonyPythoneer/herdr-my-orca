import assert from "node:assert/strict";
import { afterEach, test } from "vite-plus/test";
import {
  LITELLM_MODES,
  prepareLiteLLMRoute,
  readLiteLLMGatewayStatus,
  saveRemoteLiteLLMSettings,
  setLiteLLMGatewayMode,
  toggleLiteLLMGateway,
} from "@/app/apis/providers/litellm";
import { LITELLM_MODES as AGENT_SETTINGS_LITELLM_MODES } from "@/app/pages/agent-settings/agent-settings-litellm";

type Exec = (
  command: string,
  args: string[],
) => Promise<{ code: number; stdout: string; stderr: string }>;
type Globals = typeof globalThis & {
  __herdrExec?: Exec;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
};
const globals = globalThis as Globals;
const SETTINGS = "/home/model-gateway.json";
const calls: Array<{ command: string; args: string[] }> = [];
let files = new Map<string, string>();

const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });

function fakeHost(curl: (args: string[]) => { code: number; stdout: string }): void {
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    if (command === "mktemp") return ok("/home/.litellm-check.1\n");
    if (command === "curl") return { ...curl(args), stderr: "" };
    if (command === "sh") return ok("");
    if (command === "mv") {
      files.set(args[1], files.get(args[0]) ?? "");
      files.delete(args[0]);
      return ok();
    }
    return ok();
  };
  globals.__herdrReadTextFile = async (path) => files.get(path) ?? null;
  globals.__herdrWriteTextFile = async (path, text) => {
    files.set(path, text);
    return null;
  };
}

function savedSettings(value: unknown): void {
  files = new Map([[SETTINGS, JSON.stringify(value)]]);
}

function models(...ids: string[]) {
  return { code: 0, stdout: `${JSON.stringify({ data: ids.map((id) => ({ id })) })}\n200` };
}

afterEach(() => {
  calls.length = 0;
  files = new Map();
  delete globals.__herdrExec;
  delete globals.__herdrReadTextFile;
  delete globals.__herdrWriteTextFile;
});

test("a remote status lists sorted models and sends the key only through a header file", async () => {
  savedSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk-secret",
  });
  fakeHost(() => models("zeta", "alpha"));
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.mode, "remote");
  assert.equal(status.hasApiKey, true);
  assert.deepEqual(status.remote, { healthy: true, models: ["alpha", "zeta"] });
  const curl = calls.find((call) => call.command === "curl");
  assert.ok(curl?.args.includes("https://litellm.test/v1/models"));
  assert.equal(
    calls.some((call) =>
      call.args.some((arg) => arg.includes("sk-secret") && !arg.startsWith("/")),
    ),
    false,
  );
});

test("a stored local mode is read as quickstart", async () => {
  savedSettings({ enabled: false, mode: "local" });
  fakeHost(() => ({ code: 7 }));
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.mode, "quickstart");
});

test("a catalog that echoes the key back is rejected", async () => {
  savedSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk-secret",
  });
  fakeHost(() => models("leak-sk-secret"));
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.healthy, false);
  assert.equal(status.remote?.error, "LiteLLM returned an invalid model list.");
});

test("a failed connection reports the standard connection error", async () => {
  savedSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk-secret",
  });
  fakeHost(() => ({ code: 28, stdout: "" }));
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not connect to LiteLLM. Check the host and network.");
});

test("enabling with an empty catalog is refused before the setting is saved", async () => {
  savedSettings({
    enabled: false,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk-secret",
  });
  fakeHost(() => models());
  await assert.rejects(toggleLiteLLMGateway(true), /advertises no models/);
  assert.equal(JSON.parse(files.get(SETTINGS) ?? "{}").enabled, false);
});

test("the mode cannot change while LiteLLM is on", async () => {
  savedSettings({ enabled: true, mode: "quickstart" });
  fakeHost(() => models());
  await assert.rejects(setLiteLLMGatewayMode("remote"), /Turn LiteLLM off/);
});

test("saving remote settings reuses the saved key only for the same host", async () => {
  savedSettings({
    enabled: false,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk-saved",
  });
  fakeHost(() => models("gpt"));
  const status = await saveRemoteLiteLLMSettings("https://litellm.test/v1", "");
  assert.equal(status.hasApiKey, true);
  assert.equal(JSON.parse(files.get(SETTINGS) ?? "{}").apiKey, "sk-saved");

  await assert.rejects(
    saveRemoteLiteLLMSettings("https://other.test", ""),
    /Enter a LiteLLM API key/,
  );
});

test("saving remote settings refuses a plain HTTP host that is not local", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  fakeHost(() => models("gpt"));
  await assert.rejects(
    saveRemoteLiteLLMSettings("http://litellm.test", "sk-new"),
    /must use HTTPS/,
  );
});

test("a disabled gateway prepares a direct route", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  fakeHost(() => models());
  assert.deepEqual(await prepareLiteLLMRoute("codex"), { direct: true });
});

test("an enabled remote gateway writes a private credentials file and returns the route", async () => {
  savedSettings({
    enabled: true,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk-secret",
  });
  fakeHost(() => models("gpt"));
  const route = await prepareLiteLLMRoute("codex");
  assert.deepEqual(route, {
    host: "https://litellm.test/v1",
    configPath: "/home/litellm-gateway/credentials.json",
    id: "openai",
    models: ["gpt"],
  });
  const credentials = JSON.parse(files.get("/home/litellm-gateway/credentials.json") ?? "{}");
  assert.equal(credentials.openai.apiKey, "sk-secret");
  assert.equal(credentials.claude.host, "https://litellm.test");
});

test("a retired local setting is read as off in quickstart with an explicit message", async () => {
  savedSettings({ enabled: true, mode: "local" });
  fakeHost(() => ({ code: 7 }));
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.enabled, false);
  assert.equal(status.mode, "quickstart");
  assert.match(status.error ?? "", /managed mode was retired/);
});

test("the curl check disables user config files as its first argument", async () => {
  savedSettings({
    enabled: false,
    mode: "remote",
    host: "https://litellm.test",
    apiKey: "sk-secret",
  });
  fakeHost(() => models("gpt"));
  await readLiteLLMGatewayStatus();
  const curl = calls.find((call) => call.command === "curl");
  assert.equal(curl?.args[0], "-q");
});

test("quickstart status and address come from the CLI and its folder, never from settings", async () => {
  files = new Map([
    [SETTINGS, JSON.stringify({ enabled: true, mode: "quickstart" })],
    ["/usr/local/bin/litellm-gateway", "export LITELLM_DIR='/qs'\n"],
    ["/qs/.env", "LITELLM_PORT=4010\nLITELLM_MASTER_KEY=sk-quick\n"],
  ]);
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    if (command === "sh") return ok("/usr/local/bin/litellm-gateway\n");
    if (command === "mktemp") return ok("/home/.litellm-check.9\n");
    if (command === "test") return ok();
    if (command === "/usr/local/bin/litellm-gateway")
      return {
        code: 0,
        stdout: "LiteLLM is running\nVersion: 1.2.3\nAdmin UI: http://127.0.0.1:4010\n",
        stderr: "",
      };
    if (command === "curl") return { ...models("quick-model"), stderr: "" };
    return ok();
  };
  globals.__herdrReadTextFile = async (path) => files.get(path) ?? null;
  globals.__herdrWriteTextFile = async () => null;
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.quickstart?.running, true);
  assert.equal(status.quickstart?.version, "1.2.3");
  assert.equal(status.quickstart?.port, 4010);
  assert.equal(status.host, "http://127.0.0.1:4010");
  assert.equal(status.hasApiKey, true);
  assert.deepEqual(status.remote, { healthy: true, models: ["quick-model"] });
  const curl = calls.find((call) => call.command === "curl");
  assert.ok(curl?.args.includes("--noproxy"));
  assert.equal(
    calls.some((call) => call.args.some((arg) => arg.includes("sk-quick") && !arg.startsWith("/"))),
    false,
  );
});

test("a missing private directory fails closed before any request", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "k" });
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    if (command === "mktemp") return { code: 1, stdout: "", stderr: "nope" };
    return ok();
  };
  globals.__herdrReadTextFile = async (path) => files.get(path) ?? null;
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not prepare a private LiteLLM directory.");
  assert.equal(
    calls.some((call) => call.command === "curl"),
    false,
  );
});

test("a thrown curl is reported as a connection error and the directory is removed", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "k" });
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    if (command === "mktemp") return ok("/home/.litellm-check.1\n");
    if (command === "curl") throw new Error("offline");
    return ok();
  };
  globals.__herdrReadTextFile = async (path) => files.get(path) ?? null;
  globals.__herdrWriteTextFile = async (path, text) => {
    files.set(path, text);
    return null;
  };
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, "Could not connect to LiteLLM. Check the host and network.");
  assert.ok(
    calls.some((call) => call.command === "rm" && call.args[1] === "/home/.litellm-check.1"),
  );
});

const CONNECTION_ERROR = "Could not connect to LiteLLM. Check the host and network.";

test.for([
  ["a missing host", undefined, /Enter a valid LiteLLM API host\.$/],
  ["a malformed host", "not a url", /Enter a valid LiteLLM API host\.$/],
  ["a non-HTTP scheme", "ftp://litellm.test", /such as https:\/\/litellm\.example\.com/],
  [
    "embedded credentials",
    "https://user:pass@litellm.test",
    /such as https:\/\/litellm\.example\.com/,
  ],
  ["a query string", "https://litellm.test/?a=1", /such as https:\/\/litellm\.example\.com/],
  ["plain HTTP off this machine", "http://litellm.test", /must use HTTPS/],
] as const)("saving remote settings refuses %s", async ([, host, message]) => {
  fakeHost(() => models("m"));
  await assert.rejects(saveRemoteLiteLLMSettings(host as string, "k"), message);
});

test.for([["{broken"], ["[]"]])("an unreadable settings file (%s) fails closed", async ([text]) => {
  files = new Map([[SETTINGS, text]]);
  fakeHost(() => models("m"));
  await assert.rejects(readLiteLLMGatewayStatus(), /LiteLLM settings are invalid/);
});

test("a private header file that cannot be protected reports the connection error", async () => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "k" });
  let chmods = 0;
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    if (command === "mktemp") return ok("/tmp/litellm-check.1\n");
    if (command === "chmod") return chmods++ === 0 ? ok() : { code: 1, stdout: "", stderr: "" };
    if (command === "sh") return ok("");
    return ok();
  };
  globals.__herdrReadTextFile = async (path) => files.get(path) ?? null;
  globals.__herdrWriteTextFile = async (path, text) => {
    files.set(path, text);
    return null;
  };
  const status = await readLiteLLMGatewayStatus();
  assert.equal(status.remote?.error, CONNECTION_ERROR);
  assert.equal(
    calls.some((call) => call.command === "curl"),
    false,
  );
});

test.for([
  ["an unparsable body", "{broken\n200", /invalid model list/],
  ["a body without a data array", '{"data":1}\n200', /invalid model list/],
  ["a server error", '{"data":[]}\n500', /HTTP 500/],
] as const)("a model catalog with %s is rejected", async ([, body, message]) => {
  savedSettings({ enabled: true, mode: "remote", host: "https://litellm.test", apiKey: "k" });
  fakeHost(() => ({ code: 0, stdout: body }));
  const status = await readLiteLLMGatewayStatus();
  assert.match(String(status.remote?.error), message);
});

test("an API key written on two lines is rejected before any request", async () => {
  fakeHost(() => models("m"));
  await assert.rejects(
    saveRemoteLiteLLMSettings("https://litellm.test", "sk-line\nbreak"),
    /invalid line break/,
  );
  assert.equal(
    calls.some((call) => call.command === "curl"),
    false,
  );
});

test("an uninstalled or failing quickstart CLI reports not usable", async () => {
  savedSettings({ enabled: false, mode: "quickstart" });
  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    if (command === "sh") return ok("");
    if (command === "test") return { code: 1, stdout: "", stderr: "" };
    return ok();
  };
  globals.__herdrReadTextFile = async () => null;
  const missing = await readLiteLLMGatewayStatus();
  assert.deepEqual(missing.quickstart, { installed: false, usable: false, running: false });

  globals.__herdrExec = async (command, args) => {
    calls.push({ command, args });
    if (command === "sh") return ok("/usr/local/bin/litellm-gateway\n");
    if (command === "test") return ok();
    if (command === "/usr/local/bin/litellm-gateway") throw new Error("offline");
    return ok();
  };
  const broken = await readLiteLLMGatewayStatus();
  assert.deepEqual(broken.quickstart, {
    cli: "/usr/local/bin/litellm-gateway",
    installed: true,
    running: false,
    usable: false,
  });
});

test("the agent settings LiteLLM modes match the gateway modes", () => {
  assert.deepEqual([...AGENT_SETTINGS_LITELLM_MODES], [...LITELLM_MODES]);
});
