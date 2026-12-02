import assert from "node:assert/strict";
import { afterEach, it } from "vite-plus/test";
import {
  listWorkspacePaths,
  readGitDecorations,
  searchWorkspaceText,
} from "../../../../src/services/files/workspace-files";

type Result = { code: number; stdout?: string; stderr?: string };
type Host = typeof globalThis & {
  __herdrExec?: (command: string, args?: string[]) => Promise<Result>;
};
const host: Host = globalThis;
const calls: string[][] = [];
const exec = (handler: (command: string, args: string[]) => Result) => {
  host.__herdrExec = async (command, args = []) => {
    calls.push([command, ...args]);
    return handler(command, args);
  };
};
afterEach(() => {
  host.__herdrExec = undefined;
  calls.length = 0;
});

it("lists tracked paths through git and falls back to rg when git yields none", async () => {
  exec((command) => ({ code: 0, stdout: command === "git" ? "a.ts\0b.ts\0" : "./c.ts\0" }));
  assert.deepEqual(await listWorkspacePaths("/r", null, true), ["a.ts", "b.ts", ""]);
  exec((command) => (command === "git" ? { code: 1 } : { code: 0, stdout: "./c.ts\0d.ts\0" }));
  assert.deepEqual(await listWorkspacePaths("/r", null, true), ["c.ts", "d.ts", ""]);
  assert.equal(calls.at(-1)?.[0], "rg");
  exec(() => ({ code: 0, stdout: "x\0" }));
  assert.deepEqual(await listWorkspacePaths("/r", null, false), ["x", ""]);
});

it("reads decorations only inside a git work tree", async () => {
  exec((_command, args) =>
    args.includes("rev-parse") ? { code: 0, stdout: "/r\n" } : { code: 0, stdout: "?? n.ts\0" },
  );
  const inside = await readGitDecorations("/r", null, "/r", 100);
  assert.equal(inside.git, true);
  assert.equal(inside.decorations.statusCodes["n.ts"], "U");
  exec(() => ({ code: 128, stdout: "" }));
  const outside = await readGitDecorations("/r", null, "/r", 100);
  assert.deepEqual([outside.git, outside.decorations.statusCodes], [false, {}]);
});

it("distinguishes search results, no matches, and command errors", async () => {
  const match = "a\0" + "1:1:x\n";
  exec(() => ({ code: 0, stdout: match }));
  assert.equal(await searchWorkspaceText(["--", "x", "."], "/r", null), match);
  exec(() => ({ code: 1, stdout: "" }));
  assert.equal(await searchWorkspaceText([], "/r", null), "");
  exec(() => ({ code: 2, stderr: "regex parse error" }));
  await assert.rejects(searchWorkspaceText([], "/r", null), /regex parse error/);
  host.__herdrExec = async () => {
    throw new Error("no rg");
  };
  await assert.rejects(searchWorkspaceText([], "/r", null), /no rg/);
});
