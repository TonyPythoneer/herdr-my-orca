import { APP_PREFIX } from "@/settings/definitions/app";
import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { host, plain, resetHost } from "@/test/support/context-menu-test-host";

vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/support/context-menu-test-host")).herdrMock(),
);

import {
  changeDiscoveredWorktrees,
  closeGroup,
  copyName,
  copyPath,
  forgetProject,
  groupMenuFacts,
  openTerminalInSpace,
  toggleUnread,
  workspaceArgs,
  workspaceFolder,
  workspaceIsOpen,
} from "@/app/components/left-sidebar/workspace-context-menu-actions";

it("workspace context actions preserve selection, persistence, and clipboard values", () => {
  const effects: unknown[] = [];
  const values = new Map([["spaces.unread.v1", JSON.stringify(["space-a", "space-b"])]]);
  resetHost({
    spaces: [{ id: "space-a", name: "Project", folder: "/repo", named: true }],
    onRun: (...args: unknown[]) => effects.push(args),
  });
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
        effects.push(["localStorage.setItem", key, value]);
      },
    },
  });

  assert.deepEqual(workspaceArgs(null, "/repo", null), { folder: "/repo" });
  assert.equal(copyPath({ path: "/picked" }, { target: { id: "space-a" } }), "/picked");
  assert.equal(copyPath({}, { target: { id: "space-a" } }), "/repo");
  assert.equal(
    copyName({ name: "Branch", folder: "/repo" }, { target: { id: "space-a" } }),
    "Project",
  );
  host.spaces = [{ id: "space-a", name: "", folder: "/repo", named: true }];
  assert.equal(
    copyName(
      { name: "Branch", folder: "/repo" },
      { target: { id: "space-a", named: true, name: "" } },
    ),
    "Branch",
  );

  forgetProject("repo-id");
  toggleUnread("space-a");
  closeGroup(["space-a", "space-b"]);
  assert.deepEqual(values.get("spaces.unread.v1"), JSON.stringify(["space-b"]));
  assert.deepEqual(plain(effects), [
    [`${APP_PREFIX}-sidebar-projects.forget-project`],
    ["localStorage.setItem", "spaces.unread.v1", '["space-b"]'],
    ["space.close", { id: "space-a", confirmed: true }],
    ["space.close", { id: "space-b", confirmed: true }],
  ]);
  assert.deepEqual(plain(host.effects), [
    ["setShared", `${APP_PREFIX}-sidebar-projects.forget`, { repo: "repo-id", at: "<now>" }],
    ["setShared", "spaces.unread.v1", ["space-b"]],
  ]);
});

it("opening a terminal selects an existing workspace or creates the selected folder", () => {
  const effects: unknown[] = [];
  resetHost({
    spaces: [{ id: "space-a", folder: "/repo" }],
    onRun: (...args: unknown[]) => effects.push(args),
  });
  openTerminalInSpace(
    { folder: "/repo" },
    { tab: "space", target: { id: "space-a" } },
    "terminal.open",
  );
  openTerminalInSpace(
    { folder: "/new", machine: "remote" },
    { tab: "space", target: { id: "closed", path: "/fallback", machine: "remote" } },
    "terminal.open",
  );
  assert.deepEqual(plain(effects), [
    ["space.select", { id: "space-a" }],
    ["terminal.open", { folder: "/repo" }],
    ["layout.select", { stack: "main-content", child: "terminal-page" }],
    ["space.new", { folder: "/new", machine: "remote" }],
    ["layout.select", { stack: "main-content", child: "terminal-page" }],
  ]);
});

it("menu facts follow the group path and keep only known spaces", () => {
  resetHost({
    spaces: [
      { id: "a", folder: "/repo/main" },
      { id: "b", folder: "/repo/wt" },
      { id: "c", folder: "/other" },
    ],
  });
  const facts = groupMenuFacts({ id: "a", path: "/repo", spaces: ["a", "gone"] });
  assert.equal(facts.open, true);
  assert.deepEqual(facts.groupIds, ["a"]);
  assert.equal(facts.folder, "/repo");
  assert.deepEqual(facts.worktreeArgs, { space: "a", folder: "/repo" });

  const closed = groupMenuFacts({ id: "gone", path: "/repo" });
  assert.equal(closed.open, false);
  assert.deepEqual(closed.groupIds, ["a", "b"]);
  assert.equal(closed.openSpace?.id, "a");
});

it("copy helpers fall back to the space home and reported names", () => {
  resetHost({ spaces: [{ id: "a", name: "Named", named: true }] });
  assert.equal(workspaceFolder(null), null);
  assert.equal(workspaceIsOpen("a"), true);
  assert.equal(workspaceIsOpen("missing"), false);
  assert.equal(copyPath(undefined, { target: { id: "a" } }), "/home");
  assert.equal(copyPath({ path: "/args" }, undefined), "/args");
  assert.equal(copyName(undefined, { target: { id: "a" } }), "Named");
  assert.equal(copyName({ folder: "/repo/branch/" }, { target: { id: "missing" } }), "branch");
});

it("a non-space menu tab runs the command directly", () => {
  const effects: unknown[] = [];
  resetHost({ onRun: (...args: unknown[]) => effects.push(args) });
  openTerminalInSpace({ folder: "/repo" }, { tab: "worktree" }, "terminal.open");
  assert.deepEqual(plain(effects), [["terminal.open", { folder: "/repo" }]]);
});

it("discovered worktree visibility changes only for known actions", () => {
  const effects: unknown[] = [];
  resetHost({ onRun: (...args: unknown[]) => effects.push(args) });
  changeDiscoveredWorktrees(undefined, "show");
  changeDiscoveredWorktrees("repo", "unknown");
  assert.deepEqual(plain(effects), []);
  changeDiscoveredWorktrees("repo", "hide");
  assert.equal(plain(effects).length, 1);
  closeGroup(undefined);
  assert.equal(plain(effects).length, 1);
});

it("unread toggles tolerate a stored value that is not a list", () => {
  const values = new Map([["spaces.unread.v1", JSON.stringify({ a: true })]]);
  resetHost();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  toggleUnread("space-a");
  assert.equal(values.get("spaces.unread.v1"), JSON.stringify(["space-a"]));
});
