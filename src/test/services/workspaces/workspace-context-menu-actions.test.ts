import { APP_PREFIX } from "../../../config/definitions/app.js";
import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { host, plain, resetHost } from "../../support/context-menu-test-host.js";

vi.mock("../../stubs/herdr.ts", async () =>
  (await import("../../support/context-menu-test-host.js")).herdrMock(),
);

import {
  closeGroup,
  copyName,
  copyPath,
  forgetProject,
  openTerminalInSpace,
  toggleUnread,
  workspaceArgs,
} from "../../../ui/regions/left-sidebar/workspace-context-menu-actions.js";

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
