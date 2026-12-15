import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "vite-plus/test";
import { appHome } from "@/test/stubs/herdr";
import {
  addProviderRecord,
  deleteProviderRecord,
  testProviderHealth,
  testProviderModels,
  updateProviderRecord,
  type ProviderSaveInput,
} from "@/app/services/provider/operations";

type Globals = typeof globalThis & {
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
  __herdrExec?: Exec;
};
type Exec = (
  command: string,
  args: string[],
  options?: unknown,
) => Promise<{ code: number; stdout: string; stderr: string }>;
const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
const globals = globalThis as Globals;
const PROVIDERS = "/home/model-providers.json";
const files = new Map<string, string>();

beforeEach(() => {
  files.clear();
  globals.__herdrExec = async () => ok();
  globals.__herdrReadTextFile = async (path) => files.get(path) ?? null;
  globals.__herdrWriteTextFile = async (path, text) => {
    files.set(path, text);
    return null;
  };
});

afterEach(() => {
  delete globals.__herdrReadTextFile;
  delete globals.__herdrWriteTextFile;
  delete globals.__herdrExec;
});

const input = (): ProviderSaveInput => ({
  name: "LiteLLM",
  host: "http://127.0.0.1:4000/v1",
  key: "secret",
  link: "https://example.com/litellm",
  models: ["gpt-4o"],
  modelInfo: {},
});

test("a damaged provider file is reported and never rewritten", async () => {
  files.set(PROVIDERS, "{ nope");
  const result = await addProviderRecord(input(), "");
  assert.equal(result.ok, false);
  assert.equal(files.get(PROVIDERS), "{ nope");
});

test("deleting an unknown provider reports it and changes nothing", async () => {
  files.set(PROVIDERS, JSON.stringify({}));
  const before = files.get(PROVIDERS);
  assert.deepEqual(await deleteProviderRecord("missing", ""), {
    ok: false,
    error: "No provider is saved.",
  });
  assert.equal(files.get(PROVIDERS), before);
});

test("a failed host write reports the failure and leaves the saved file untouched", async () => {
  files.set(PROVIDERS, JSON.stringify({}));
  const before = files.get(PROVIDERS);
  globals.__herdrExec = async () => {
    throw new Error("host unavailable");
  };
  assert.deepEqual(await addProviderRecord(input(), ""), {
    ok: false,
    error: "Could not write model-providers.json.",
  });
  assert.equal(files.get(PROVIDERS), before);
});
test("adding a provider keeps the existing selection and removes the replaced icon", async () => {
  files.set(
    PROVIDERS,
    JSON.stringify({
      litellm: {
        name: "LiteLLM",
        host: "http://h",
        apiKey: "k",
        link: "",
        selectedModel: { m: "y" },
      },
    }),
  );
  const removed: string[][] = [];
  globals.__herdrExec = async (command, args) => {
    if (command === "rm") removed.push(args);
    return ok();
  };
  const added = await addProviderRecord({ ...input(), name: "LiteLLM 2" }, "");
  assert.equal(added.ok, true);
  const updated = await updateProviderRecord("litellm", input(), "/outside.png");
  assert.equal(updated.ok, true);
  assert.equal(updated.ok && updated.id, "litellm");
  assert.deepEqual(updated.ok && updated.record.selectedModel, { m: "y" });
  assert.deepEqual(removed, []);
  assert.deepEqual(Object.keys(JSON.parse(files.get(PROVIDERS) ?? "{}")), ["litellm", "litellm-2"]);
  assert.equal(JSON.parse(files.get(PROVIDERS) ?? "{}").litellm.selectedModel.m, "y");
  assert.equal(added.ok && added.id, "litellm-2");
});

test("updating a provider removes the icon it replaced", async () => {
  const home = appHome();
  const stale = `${home}/provider-icons/old.png`;
  files.set(
    PROVIDERS,
    JSON.stringify({ p1: { name: "P", host: "http://h", apiKey: "k", iconPath: stale } }),
  );
  const removed: string[][] = [];
  globals.__herdrExec = async (command, args) => {
    if (command === "rm") removed.push(args);
    return ok();
  };
  const updated = await updateProviderRecord("p1", input(), `${home}/provider-icons/new.png`);
  assert.equal(updated.ok, true);
  assert.equal(updated.ok && updated.record.iconPath, `${home}/provider-icons/new.png`);
  assert.deepEqual(removed, [["-f", stale]]);
});

test("updating a damaged file reports it without writing", async () => {
  files.set(PROVIDERS, "{ nope");
  assert.deepEqual(await updateProviderRecord("p1", input(), ""), {
    ok: false,
    error: "model-providers.json is not valid JSON.",
  });
});

test("deleting a provider rewrites the file and removes both icons", async () => {
  const home = appHome();
  files.set(
    PROVIDERS,
    JSON.stringify({
      p1: { name: "P", host: "http://h", apiKey: "k", iconPath: `${home}/provider-icons/a.png` },
      p2: { name: "Q", host: "http://h", apiKey: "k", iconPath: `${home}/provider-icons/a.png` },
    }),
  );
  const removed: string[][] = [];
  globals.__herdrExec = async (command, args) => {
    if (command === "rm") removed.push(args);
    return ok();
  };
  const deleted = await deleteProviderRecord("p1", `${home}/provider-icons/b.png`);
  assert.equal(deleted.ok, true);
  assert.deepEqual(Object.keys(JSON.parse(files.get(PROVIDERS) ?? "{}")), ["p2"]);
  assert.deepEqual(removed, [
    ["-f", `${home}/provider-icons/a.png`],
    ["-f", `${home}/provider-icons/b.png`],
  ]);
  assert.equal((await deleteProviderRecord("p9", "/outside.png")).ok, false);
});

test.each([["a\nb", "mktemp"]] as const)(
  "testProviderModels rejects keys with line breaks before touching the host",
  async (key) => {
    const calls: string[] = [];
    globals.__herdrExec = async (command) => {
      calls.push(command);
      return ok();
    };
    const verdict = await testProviderModels("http://h", key);
    assert.equal(verdict.ok, false);
    assert.deepEqual(calls, []);
  },
);

test.each([
  ["failed", async () => ok(""), "Cannot connect"],
  ["escaping", async () => ok("/tmp/x\n"), "Cannot connect"],
  [
    "unreadable connection",
    async () => {
      throw new Error("offline");
    },
    "Cannot connect",
  ],
] as const)(
  "testProviderModels fails closed when the temporary directory is %s",
  async (_label, mktemp, expected) => {
    globals.__herdrExec = async (command, args) =>
      command === "mktemp" ? mktemp() : ok(args.includes("curl") ? "[]\n200" : "");
    const verdict = await testProviderModels("http://h", "key");
    assert.equal(verdict.ok, false);
    assert.equal(verdict.ok ? "" : verdict.error, expected);
  },
);

test.each([
  [200, { ok: true }],
  [401, { ok: false, error: "Key rejected" }],
  [403, { ok: false, error: "Key rejected" }],
  [404, { ok: false, error: "No /models at this host" }],
  [502, { ok: false, error: "Cannot connect" }],
] as const)(
  "testProviderHealth sends a capped GET and judges HTTP %s",
  async (status, expected) => {
    const home = appHome();
    const dir = `${home}/.provider-test.abc`;
    const seen: string[][] = [];
    globals.__herdrExec = async (command, args) => {
      seen.push([command, ...args]);
      if (command === "mktemp") return ok(`${dir}\n`);
      if (command === "curl") return ok(`\n${status}`);
      return ok();
    };
    const verdict = await testProviderHealth("http://h", "key");
    assert.deepEqual(verdict, expected);
    const curl = seen.find(([command]) => command === "curl");
    assert.ok(curl);
    assert.equal(curl.includes("-I"), false);
    assert.ok(curl.includes("--max-filesize"));
    assert.ok(curl.includes("4096"));
    assert.ok(curl.includes("http://h/models"));
    assert.equal(files.get(`${dir}/headers`), "Authorization: Bearer key\n");
    assert.deepEqual(seen.at(-1), ["rm", "-rf", dir]);
  },
);

test("testProviderHealth rejects keys with line breaks before touching the host", async () => {
  const calls: string[] = [];
  globals.__herdrExec = async (command) => {
    calls.push(command);
    return ok();
  };
  const verdict = await testProviderHealth("http://h", "key\r\nx");
  assert.equal(verdict.ok, false);
  assert.deepEqual(calls, []);
});

test("testProviderHealth treats a thrown curl as unreachable and cleans up", async () => {
  const home = appHome();
  const dir = `${home}/.provider-test.abc`;
  const removed: string[][] = [];
  globals.__herdrExec = async (command, args) => {
    if (command === "mktemp") return ok(`${dir}\n`);
    if (command === "curl") throw new Error("offline");
    if (command === "rm") removed.push(args);
    return ok();
  };
  const verdict = await testProviderHealth("http://h", "key");
  assert.equal(verdict.ok, false);
  assert.deepEqual(removed, [["-rf", dir]]);
});

test("testProviderModels stages a private header file and reads the trailing status", async () => {
  const home = appHome();
  const dir = `${home}/.provider-test.abc`;
  const seen: string[][] = [];
  globals.__herdrExec = async (command, args) => {
    seen.push([command, ...args]);
    if (command === "mktemp") return ok(`${dir}\n`);
    if (command === "curl") return ok('{"data":[{"id":"gpt"}]}\n200');
    return ok();
  };
  const verdict = await testProviderModels("http://h", "key");
  assert.deepEqual(verdict, { ok: true, models: ["gpt"] });
  assert.deepEqual(seen[0]?.[0], "mktemp");
  assert.deepEqual(seen[1]?.slice(0, 2), ["chmod", "600"]);
  assert.ok(
    seen.some(([command, ...args]) => command === "curl" && args.includes("http://h/models")),
  );
  assert.deepEqual(seen.at(-1), ["rm", "-rf", dir]);
  assert.equal(files.get(`${dir}/headers`), "Authorization: Bearer key\n");
});

test("testProviderModels fails when the header file cannot be protected", async () => {
  const home = appHome();
  const dir = `${home}/.provider-test.abc`;
  globals.__herdrExec = async (command) =>
    command === "mktemp"
      ? ok(`${dir}\n`)
      : { code: command === "chmod" ? 1 : 0, stdout: "", stderr: "" };
  const verdict = await testProviderModels("http://h", "key");
  assert.equal(verdict.ok, false);
});
test("updating a damaged file reports it and deleting refuses a failed write", async () => {
  files.set(PROVIDERS, "{ nope");
  assert.equal((await updateProviderRecord("p1", input(), "")).ok, false);
  files.set(PROVIDERS, JSON.stringify({ p1: { name: "P" } }));
  globals.__herdrWriteTextFile = async () => {
    throw new Error("read only");
  };
  assert.deepEqual(await deleteProviderRecord("p1", ""), {
    ok: false,
    error: "Could not write model-providers.json.",
  });
});

test("testProviderModels treats a thrown curl as unreachable and cleans up", async () => {
  const home = appHome();
  const dir = `${home}/.provider-test.abc`;
  const removed: string[][] = [];
  globals.__herdrExec = async (command, args) => {
    if (command === "mktemp") return ok(`${dir}\n`);
    if (command === "curl") throw new Error("offline");
    if (command === "rm") removed.push(args);
    return ok();
  };
  const verdict = await testProviderModels("http://h", "key");
  assert.equal(verdict.ok, false);
  assert.deepEqual(removed, [["-rf", dir]]);
});
