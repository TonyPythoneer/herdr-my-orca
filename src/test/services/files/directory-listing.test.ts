import assert from "node:assert/strict";
import { afterEach, it } from "vite-plus/test";
import { directory } from "../../../../src/services/files/directory-listing";

type Host = typeof globalThis & {
  __herdrExec?: (
    command: string,
    args?: string[],
  ) => Promise<{ code: number; stdout?: string; stderr?: string }>;
  __herdrWindow?: () => { platform: string } | null;
};
const host: Host = globalThis;
afterEach(() => {
  host.__herdrExec = undefined;
  host.__herdrWindow = undefined;
});

it("parses the shell listing into directories, links and files", async () => {
  host.__herdrExec = async () => ({ code: 0, stdout: "d\0src\0l\0link\0f\0a.ts\0" });
  assert.deepEqual(await directory("/repo", null), [
    { name: "src", dir: true, link: false },
    { name: "link", dir: false, link: true },
    { name: "a.ts", dir: false, link: false },
  ]);
});

it("reports the shell error when the folder cannot be listed", async () => {
  host.__herdrExec = async () => ({ code: 1, stdout: "", stderr: "denied" });
  await assert.rejects(directory("/repo", null), /denied/);
  host.__herdrExec = async () => ({ code: 1, stdout: "" });
  await assert.rejects(directory("/repo", null), /Cannot list this folder/);
});

it("lists through powershell on a local windows host", async () => {
  host.__herdrWindow = () => ({ platform: "windows" });
  let command = "";
  host.__herdrExec = async (name) => {
    command = name;
    return { code: 0, stdout: '{"name":"x","dir":true,"link":false}' };
  };
  assert.deepEqual(await directory("C:\\repo", null), [{ name: "x", dir: true, link: false }]);
  assert.equal(command, "powershell");
});
