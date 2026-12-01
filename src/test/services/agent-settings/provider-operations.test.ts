import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "vite-plus/test";
import {
  addProviderRecord,
  deleteProviderRecord,
  type ProviderSaveInput,
} from "../../../../src/services/agent-settings/provider-operations.ts";

type Globals = typeof globalThis & {
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
  __herdrExec?: () => Promise<never>;
};
const globals = globalThis as Globals;
const PROVIDERS = "/home/app/model-providers.json";
const files = new Map<string, string>();

beforeEach(() => {
  files.clear();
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
  files.set(PROVIDERS, JSON.stringify({ providers: {} }));
  const before = files.get(PROVIDERS);
  assert.deepEqual(await deleteProviderRecord("missing", ""), {
    ok: false,
    error: "No provider is saved.",
  });
  assert.equal(files.get(PROVIDERS), before);
});

test("a failed host write reports the failure and leaves the saved file untouched", async () => {
  files.set(PROVIDERS, JSON.stringify({ providers: {} }));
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
