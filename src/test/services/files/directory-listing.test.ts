import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, it } from "vite-plus/test";
import { listDirectories } from "../../../../src/services/files/directory-listing";

type Host = typeof globalThis & {
  __herdrExec?: (
    command: string,
    args?: string[],
    options?: { cwd?: string; on?: string | null; timeout?: number },
  ) => Promise<{ code: number; stdout?: string; stderr?: string }>;
  __herdrWindow?: () => { platform: string } | null;
};
const host: Host = globalThis;
async function list(paths: string[], on: string | null = null, timeout?: number) {
  const result = [];
  for await (const entry of listDirectories(paths, on, timeout)) result.push(entry);
  return result;
}
afterEach(() => {
  host.__herdrExec = undefined;
  host.__herdrWindow = undefined;
});

it("parses the shell listing into directories, links and files", async () => {
  host.__herdrExec = async () => ({ code: 0, stdout: "d\0src\0l\0link\0f\0a.ts\0end\0" });
  assert.deepEqual(await list(["/repo"]), [
    [
      { name: "src", dir: true, link: false },
      { name: "link", dir: false, link: true },
      { name: "a.ts", dir: false, link: false },
    ],
  ]);
});

it("keeps directory symlinks marked and forwards the listing timeout", async () => {
  let timeout: number | undefined;
  host.__herdrExec = async (_command, _args, options) => {
    timeout = options?.timeout;
    return { code: 0, stdout: "L\0linked-dir\0d\0src\0end\0" };
  };
  assert.deepEqual(await list(["/repo"], null, 1200), [
    [
      { name: "linked-dir", dir: true, link: true },
      { name: "src", dir: true, link: false },
    ],
  ]);
  assert.equal(timeout, 1200);
});

it("marks real directory symlinks so nested scans can skip them", async () => {
  const root = mkdtempSync(join(tmpdir(), "orca-linked-folders-"));
  try {
    const target = join(root, "target");
    mkdirSync(target);
    symlinkSync(target, join(root, "linked"), "dir");
    host.__herdrExec = async (command, args = []) => ({
      code: 0,
      stdout: execFileSync(command, args, { encoding: "utf8" }),
    });
    assert.deepEqual(await list([root], "remote"), [
      [
        { name: "linked", dir: true, link: true },
        { name: "target", dir: true, link: false },
      ],
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("reports the shell error when the folder cannot be listed", async () => {
  host.__herdrExec = async () => ({ code: 1, stdout: "", stderr: "denied" });
  await assert.rejects(list(["/repo"]), /denied/);
  host.__herdrExec = async () => ({ code: 1, stdout: "" });
  await assert.rejects(list(["/repo"]), /Cannot list/);
});

it("distinguishes an absent path from an unreadable listing", async () => {
  const root = mkdtempSync(join(tmpdir(), "orca-missing-folder-"));
  try {
    host.__herdrExec = async (command, args = []) => ({
      code: 0,
      stdout: execFileSync(command, args, { encoding: "utf8" }),
    });
    const [missing] = await list([join(root, "missing")], "remote");
    assert.ok(missing instanceof Error);
    assert.equal(missing.code, "ENOENT");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("lists through powershell on a local windows host", async () => {
  host.__herdrWindow = () => ({ platform: "windows" });
  let command = "";
  host.__herdrExec = async (name) => {
    command = name;
    return { code: 0, stdout: '[[{"name":"x","dir":true,"link":false}]]' };
  };
  assert.deepEqual(await list(["C:\\repo"]), [[{ name: "x", dir: true, link: false }]]);
  assert.equal(command, "powershell");
});

it("identifies an absent path returned by powershell", async () => {
  host.__herdrWindow = () => ({ platform: "windows" });
  host.__herdrExec = async () => ({ code: 0, stdout: '[{"missing":true}]' });
  const [missing] = await list(["C:\\missing"]);
  assert.ok(missing instanceof Error);
  assert.equal(missing.code, "ENOENT");
});

it("lists the root and 100 folders in one host call and identifies a missing folder", async () => {
  const root = mkdtempSync(join(tmpdir(), "orca-folders-"));
  try {
    const folders = Array.from({ length: 100 }, (_, index) => join(root, String(index)));
    for (const folder of folders) mkdirSync(folder);
    writeFileSync(join(folders[99], "name:with\nnewline"), "");
    let calls = 0;
    host.__herdrExec = async (command, args = []) => {
      calls++;
      return { code: 0, stdout: execFileSync(command, args, { encoding: "utf8" }) };
    };
    const result = await list([root, ...folders, join(root, "missing")], "remote");
    assert.equal(calls, 1);
    assert.equal(result.length, 102);
    assert.deepEqual(result[100], [{ name: "name:with\nnewline", dir: false, link: false }]);
    assert.match(String(result[101]), /Cannot list this folder/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("resumes at the next directory when the shell ends a batch early", async () => {
  const requested: string[][] = [];
  host.__herdrExec = async (_program, args = []) => {
    requested.push(args.slice(3));
    return { code: 0, stdout: "end\0" };
  };
  assert.deepEqual(await list(["/repo", "/repo/src"]), [[], []]);
  assert.deepEqual(requested, [["/repo", "/repo/src"], ["/repo/src"]]);
});
