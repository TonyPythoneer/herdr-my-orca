import assert from "node:assert/strict";
import { afterEach, test } from "vite-plus/test";
import { md5Hex } from "@/app/services/provider/md5";
import {
  commitProviderRecords,
  getProviderRecords,
  refreshProviderRecords,
  rememberProviderSelectedModel,
} from "@/app/stores/provider/provider-records";

type HostGlobals = typeof globalThis & {
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
};
const host = globalThis as HostGlobals;
const PROVIDER_FILE = "/home/model-providers.json";

afterEach(() => {
  delete host.__herdrReadTextFile;
  delete host.__herdrWriteTextFile;
});

test.each([
  ["", "d41d8cd98f00b204e9800998ecf8427e"],
  ["abc", "900150983cd24fb0d6963f7d28e17f72"],
  ["provider 中文", "020ee70a6813e6358f0b4e9532e8fb0a"],
])("md5Hex hashes %j to %s", (text, expected) => {
  assert.equal(md5Hex(text), expected);
});

test("refresh updates the store only when the file hash changes", async () => {
  const first = JSON.stringify({ p1: { name: "P1", host: "http://h/v1", models: ["m1"] } });
  host.__herdrReadTextFile = async () => first;
  const loaded = await refreshProviderRecords();
  assert.deepEqual(Object.keys(loaded), ["p1"]);
  const cached = await refreshProviderRecords();
  assert.strictEqual(cached, loaded);
  assert.strictEqual(getProviderRecords(), loaded);

  const second = JSON.stringify({ p2: { name: "P2", host: "http://h/v1", models: ["m2"] } });
  host.__herdrReadTextFile = async () => second;
  const changed = await refreshProviderRecords();
  assert.deepEqual(Object.keys(changed), ["p2"]);
  assert.notStrictEqual(changed, loaded);
});

test("refresh reads a malformed file as an empty provider set", async () => {
  host.__herdrReadTextFile = async () => "{";
  assert.deepEqual(await refreshProviderRecords(), {});
});

test("commitProviderRecords stores the written records without re-reading the file", async () => {
  const text = JSON.stringify({ p1: { name: "Written", host: "http://h/v1" } });
  const records = { p1: { name: "Written", host: "http://h/v1" } };
  commitProviderRecords(records, text);
  host.__herdrReadTextFile = async () => text;
  assert.strictEqual(await refreshProviderRecords(), records);
});

test("rememberProviderSelectedModel writes the selection and updates the store", async () => {
  const initial = JSON.stringify({ p1: { host: "http://h/v1", selectedModel: { codex: "old" } } });
  let disk = initial;
  host.__herdrReadTextFile = async () => disk;
  host.__herdrWriteTextFile = async (_path, text) => {
    disk = text;
    return null;
  };
  await refreshProviderRecords();
  const updated = await rememberProviderSelectedModel("p1", "claude", "new");
  assert.deepEqual(updated.p1.selectedModel, { codex: "old", claude: "new" });
  assert.strictEqual(getProviderRecords(), updated);
  assert.deepEqual(JSON.parse(disk).p1.selectedModel, { codex: "old", claude: "new" });
});
