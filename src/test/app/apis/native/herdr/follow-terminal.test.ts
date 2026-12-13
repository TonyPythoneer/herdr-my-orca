import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  ensureTargetSpace,
  finishMove,
  moveTerminalInto,
  movedState,
  till,
  type Cx,
  type KnownSpace,
} from "@/app/apis/native/herdr/follow-terminal";
import type { Move } from "@/app/apis/system/git/wt-follow";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { PANE__COMMAND_ID } from "@/settings/definitions/pane-commands";

const host = vi.hoisted(() => ({
  spaces: [] as unknown[],
  panes: [] as unknown[],
  shared: {} as Record<string, unknown>,
  runs: [] as unknown[][],
  notes: [] as unknown[],
  sleeps: 0,
  onSleep: null as null | (() => void),
}));

vi.mock("herdr", () => ({
  spaces: () => host.spaces,
  panes: () => host.panes,
  shared: (key: string) => host.shared[key],
  setShared: (key: string, value: unknown) => {
    host.shared[key] = value;
  },
  notify: (value: unknown) => {
    host.notes.push(value);
  },
}));
vi.mock("@/app/apis/native/herdr/core-routing", () => ({
  run: (name: string, args?: unknown) => {
    host.runs.push([name, args]);
  },
}));

const cx: Cx = {
  notify: () => undefined,
  sleep: async () => {
    host.sleeps += 1;
    host.onSleep?.();
  },
  spawn: () => undefined,
  timer: { every: () => ({}) },
};

const move: Move = {
  terminal: "term-1",
  app: "Claude",
  to: "/repo/wt",
  branch: "feat/x",
  from: { space: "space-1", folder: "/repo", tab: "tab-1", active: false, onlyTerminal: true },
};

const space = (id: string, folder: string, extra: Record<string, unknown> = {}): KnownSpace =>
  ({
    id,
    folder,
    checkout: null,
    ...extra,
  }) as KnownSpace;

beforeEach(() => {
  host.spaces = [];
  host.panes = [];
  host.shared = {};
  host.runs = [];
  host.notes = [];
  host.sleeps = 0;
  host.onSleep = null;
});

test("movedState defaults to an empty record", () => {
  assert.deepEqual(movedState(), {});
  host.shared["wt-follow.moved"] = { "term-1": "/repo/wt" };
  assert.deepEqual(movedState(), { "term-1": "/repo/wt" });
});

test("till returns immediately when the predicate already holds", async () => {
  assert.equal(await till(cx, () => true), true);
  assert.equal(host.sleeps, 0);
});

test("till polls until the predicate holds", async () => {
  let checks = 0;
  const ok = () => {
    checks += 1;
    return checks >= 3;
  };
  assert.equal(await till(cx, ok, 200), true);
  assert.equal(host.sleeps, 2);
});

test("till gives up after the wait budget", async () => {
  assert.equal(await till(cx, () => false, 100), false);
  assert.equal(host.sleeps, 2);
});

test("ensureTargetSpace reuses a matching checkout without creating a space", async () => {
  const known = [space("existing", "/repo/wt", { checkout: { top: "/repo/wt" } })];
  const result = await ensureTargetSpace(move, known, cx);
  assert.equal(result?.target.id, "existing");
  assert.equal(result?.spareTab, null);
  assert.deepEqual(host.runs, []);
});

test("ensureTargetSpace creates a space and exposes its first tab", async () => {
  host.onSleep = () => {
    host.spaces = [{ id: "new", folder: "/repo/wt", tabs: [{ id: "spare" }] }];
  };
  const result = await ensureTargetSpace(move, [], cx);
  assert.equal(result?.target.id, "new");
  assert.equal(result?.spareTab, "spare");
  assert.deepEqual(host.runs, [[HERDR__COMMAND_ID.spaceNew, { folder: "/repo/wt", focus: false }]]);
});

test("ensureTargetSpace returns null when the space never appears", async () => {
  assert.equal(await ensureTargetSpace(move, [], cx), null);
});

test("moveTerminalInto parks and keeps a terminal that lands immediately", async () => {
  host.spaces = [
    { id: "space-1", folder: "/repo", active: true },
    { id: "space-2", folder: "/repo/wt", active: false, tabs: [{ id: "tab-9" }] },
  ];
  host.panes = [{ terminal: "term-1", tab: "tab-9" }];
  const tab = await moveTerminalInto(move, { id: "space-2" }, cx);
  assert.equal(tab, "tab-9");
  assert.deepEqual(host.runs, [
    [HERDR__COMMAND_ID.tabNew, { space: "space-1", folder: "/repo", focus: false }],
    [HERDR__COMMAND_ID.spaceSelect, { id: "space-2" }],
    [HERDR__COMMAND_ID.terminalPark, { terminal: "term-1" }],
    [HERDR__COMMAND_ID.terminalKeep, { terminal: "term-1", place: "tab" }],
  ]);
});

test("moveTerminalInto retries until the terminal lands", async () => {
  host.spaces = [
    { id: "space-1", folder: "/repo" },
    { id: "space-2", folder: "/repo/wt", tabs: [{ id: "tab-9" }] },
  ];
  let sleeps = 0;
  host.onSleep = () => {
    sleeps += 1;
    if (sleeps === 2) host.panes = [{ terminal: "term-1", tab: "tab-9" }];
    if (sleeps === 1)
      host.spaces = [{ id: "space-2", folder: "/repo/wt", active: true, tabs: [{ id: "tab-9" }] }];
  };
  assert.equal(await moveTerminalInto(move, { id: "space-2" }, cx), "tab-9");
});

test("moveTerminalInto returns null when the terminal never lands", async () => {
  host.spaces = [{ id: "space-1", folder: "/repo" }];
  assert.equal(await moveTerminalInto(move, { id: "space-2" }, cx), null);
});

test("finishMove renames, closes the spare tab, records the move and notifies", () => {
  host.shared["wt-follow.moved"] = { old: "/old" };
  finishMove(move, "tab-9", "spare-1", "before-1");
  assert.deepEqual(host.runs, [
    [HERDR__COMMAND_ID.tabRename, { id: "tab-9", name: "Claude" }],
    [PANE__COMMAND_ID.closeTab, { id: "spare-1" }],
    [HERDR__COMMAND_ID.spaceSelect, { id: "before-1" }],
  ]);
  assert.deepEqual(host.shared["wt-follow.moved"], { old: "/old", "term-1": "/repo/wt" });
  assert.deepEqual(host.notes, [
    {
      title: "Claude is in feat/x",
      body: "Its tab moved to /repo/wt.",
      level: "success",
    },
  ]);
});

test("finishMove skips the spare tab and the restore when the source was active", () => {
  const active = { ...move, branch: null, from: { ...move.from, active: true, tabName: "Named" } };
  finishMove(active, "tab-9", "tab-9", null);
  assert.deepEqual(host.runs, [[HERDR__COMMAND_ID.tabRename, { id: "tab-9", name: "Named" }]]);
  assert.equal((host.notes[0] as { title: string }).title, "Claude is in wt");
});
