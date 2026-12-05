import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "../../../stubs/gpui-kit.ts";
import type { ExecResult } from "../../../stubs/herdr.ts";
import Changes from "../../../../ui/regions/source-control/native-source-control.js";
import { SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT } from "../../../../config/system-settings/source-control.js";

type Space = { active: boolean; folder: string; machine: string; id: string };
type Exec = (command: string, args: string[], options?: unknown) => Promise<ExecResult>;

const host = vi.hoisted((): { exec: Exec; spaces: () => Space[]; watchFolder: () => unknown } => ({
  exec: async () => ({ code: 0, stdout: "", stderr: "" }),
  spaces: () => [],
  watchFolder: () => new Promise(() => {}),
}));

vi.mock("../../../stubs/herdr.ts", () => ({
  exec: (command: string, args: string[], options?: unknown) => host.exec(command, args, options),
  spaces: () => host.spaces(),
  watchFolder: () => host.watchFolder(),
}));

function asContext(value: unknown): Context {
  return value as Context;
}

test("refresh separates index and worktree counts, preserves paths and caps porcelain records", async () => {
  host.spaces = () => [{ active: true, folder: "/repo", machine: "remote", id: "s" }];
  const status = [
    "MM dir/a\tb",
    "AD bin",
    "DU conflicted",
    ...Array(998).fill("?? untracked"),
  ].join("\0");
  const calls: string[][] = [];
  host.exec = async (bin, args, options) => {
    assert.equal(bin, "git");
    assert.deepEqual(options, { cwd: "/repo", on: "remote" });
    calls.push(args);
    let stdout = "/repo\n";
    if (args.includes("status")) stdout = status;
    if (args.includes("diff"))
      stdout = args.includes("--cached") ? "1\t2\tdir/a\tb\0-\t-\tbin\0" : "3\t4\tdir/a\tb\0";
    return { code: 0, stdout, stderr: "" };
  };
  const view = new Changes();
  Object.assign(view, { input: { set_value() {} } });
  const cx = {
    task: Promise.resolve() as Promise<unknown>,
    spawn(fn: (value: Context) => unknown) {
      cx.task = Promise.resolve(fn(asContext(cx)));
    },
    notify() {},
  };
  view.refresh(asContext(cx));
  await cx.task;
  assert.equal(calls.length, 4);
  assert.equal(view.error, null);
  assert.equal(view.limited, true);
  assert.equal(view.loading, false);
  assert.equal(view.files.length, 1002);
  assert.deepEqual(
    view.files.slice(0, 5).map((f) => [f.path, f.section, f.status, f.add, f.del]),
    [
      ["dir/a\tb", "staged", "M", 1, 2],
      ["dir/a\tb", "changes", "M", 3, 4],
      ["bin", "staged", "A", 0, 0],
      ["bin", "changes", "D", 0, 0],
      ["conflicted", "conflicts", "!", 0, 0],
    ],
  );
  assert.equal(view.files[2].binary, true);
  assert.equal(view.files[4].xy, "DU");
  assert.equal(view.files.at(-1)?.fresh, true);
});

test("closing the view cancels the folder watch and stops the watch loop", async () => {
  const watches: { cancelled: boolean; settle: () => void }[] = [];
  host.watchFolder = () => {
    let settle: () => void = () => undefined;
    const pending = Object.assign(
      new Promise<string[]>((resolve) => {
        settle = () => resolve([]);
      }),
      {
        cancel() {
          watch.cancelled = true;
          settle();
        },
      },
    );
    const watch = { cancelled: false, settle };
    watches.push(watch);
    return pending;
  };
  const view = Object.assign(new Changes(), { watchGeneration: 0, closed: false });
  const cx = {
    task: Promise.resolve() as Promise<unknown>,
    spawn(fn: (value: Context) => unknown) {
      cx.task = Promise.resolve(fn(asContext(cx)));
    },
    notify() {},
  };
  view.watch("/repo", asContext(cx));
  assert.equal(watches.length, 1);
  view.close();
  await cx.task;
  assert.equal(watches[0].cancelled, true);
  assert.equal(watches.length, 1);
});

test("commit actions include staged files and conflicts beyond the display limit", async () => {
  host.spaces = () => [{ active: true, folder: "/repo", machine: "remote", id: "s" }];
  let status = " M visible\0".repeat(SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT) + "A  staged\0";
  host.exec = async (_bin, args) => ({
    code: 0,
    stdout: args.includes("status") ? status : args.includes("rev-parse") ? "/repo\n" : "",
    stderr: "",
  });
  const view = Object.assign(new Changes(), { input: { set_value() {} } });
  const cx = {
    task: Promise.resolve() as Promise<unknown>,
    spawn(fn: (value: Context) => unknown) {
      cx.task = Promise.resolve(fn(asContext(cx)));
    },
    notify() {},
  };
  view.refresh(asContext(cx));
  await cx.task;
  view.message = "Commit only the staged file";
  assert.equal(
    view.files.some((file) => file.section === "staged"),
    false,
  );
  assert.equal(view.primaryAction().label, "Commit");
  assert.equal(view.primaryAction().disabled, false);

  status += "UU conflict\0";
  view.refresh(asContext(cx));
  await cx.task;
  assert.equal(view.primaryAction().reason, "Resolve conflicts before committing");
});

test("switching during a load starts the new workspace refresh as soon as the old one ends", async () => {
  let folder = "/old";
  host.spaces = () => [{ active: true, folder, machine: "remote", id: folder }];
  let finishStatus = () => {};
  const oldStatus = new Promise<void>((resolve) => {
    finishStatus = () => resolve();
  });
  let markStarted = () => {};
  const statusStarted = new Promise<void>((resolve) => {
    markStarted = () => resolve();
  });
  host.exec = async (_bin, args) => {
    if (args.includes("rev-parse")) return { code: 0, stdout: `${folder}\n`, stderr: "" };
    if (!args.includes("status")) return { code: 0, stdout: "", stderr: "" };
    if (folder !== "/old") return { code: 0, stdout: "?? new.txt\0", stderr: "" };
    markStarted();
    await oldStatus;
    return { code: 0, stdout: "?? old.txt\0", stderr: "" };
  };
  const view = Object.assign(new Changes(), { input: { set_value() {} } });
  const cx = {
    task: Promise.resolve() as Promise<unknown>,
    spawn(fn: (value: Context) => unknown) {
      cx.task = Promise.resolve(fn(asContext(cx)));
    },
    notify() {},
  };
  view.refresh(asContext(cx));
  await statusStarted;
  const first = cx.task;
  folder = "/new";
  view.refresh(asContext(cx));
  assert.deepEqual(view.files, []);
  finishStatus();
  await first;
  await cx.task;
  assert.equal(view.root, "/new");
  assert.deepEqual(
    view.files.map((file) => file.path),
    ["new.txt"],
  );
});
