import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  initializeSharedProjectCatalog,
  projectContainsFolder,
  projectRuntimeSnapshot,
  readProjectGitScope,
  readUserProjects,
  registerUserProjects,
  removeUserProject,
} from "@/app/stores/workspace/project-catalog";

import {
  PROJECTS__CATALOG_SHARED_KEY,
  PROJECTS__GIT_SCOPE_KEY,
} from "@/settings/system-settings/projects-policy";

const host = vi.hoisted(() => ({
  shared: new Map<string, unknown>(),
  files: new Map<string, string>(),
  unreadableDirectories: new Set<string>(),
}));
vi.mock("@/test/stubs/herdr.ts", () => {
  return {
    appHome: () => "/app",
    window: () => ({ platform: "macos" }),
    exec: async (_command: string, args: string[]) => {
      const directory = args[3] + "/";
      if (host.unreadableDirectories.has(directory)) return { code: 0, stdout: "error\0" };
      const entries = [...host.files.keys()].flatMap((path) => {
        if (!path.startsWith(directory)) return [];
        const [name, remainder] = path.slice(directory.length).split("/", 2);
        return remainder ? [`d\0${name}\0`] : [`f\0${name}\0`];
      });
      return {
        code: 0,
        stdout: entries.length ? [...new Set(entries)].join("") + "end\0" : "missing\0",
      };
    },
    readTextFile: async (path: string) => host.files.get(path) ?? null,
    shared: (key: string) => host.shared.get(key),
    setShared: (key: string, value: unknown) => host.shared.set(key, value),
  };
});

beforeEach(() => {
  host.shared.clear();
  host.files.clear();
  host.unreadableDirectories.clear();
});

test("recovers projects from legacy mods and picker overlays and retains removals on reopen", async () => {
  host.files.set(
    "/app/data/orca-sidebar-top/store.json",
    JSON.stringify({ "projects.saved.v1": '["/repo/orca"]' }),
  );
  host.files.set(
    "/app/data/orca-sidebar-top/store-0011223344556677.json",
    JSON.stringify({ "projects.saved.v1": '["/repo/orca","/repo/docs"]' }),
  );
  host.files.set(
    "/app/data/orca-workspace-settings/store-0011223344556677.json",
    JSON.stringify({
      "projects.catalog.v1": '[{"folder":"/repo/remote","machine":"remote"}]',
      "git.cache.v2": '{"unregistered":{"repo":"/never-admitted"}}',
    }),
  );
  await initializeSharedProjectCatalog();
  assert.deepEqual(readUserProjects(), [
    { folder: "/repo/orca", machine: null },
    { folder: "/repo/docs", machine: null },
    { folder: "/repo/remote", machine: "remote" },
  ]);

  removeUserProject("/repo/orca", null);
  const saved = host.shared.get(PROJECTS__CATALOG_SHARED_KEY);
  host.shared.clear();
  host.shared.set(PROJECTS__CATALOG_SHARED_KEY, JSON.parse(JSON.stringify(saved)));
  await initializeSharedProjectCatalog();
  assert.deepEqual(readUserProjects(), [
    { folder: "/repo/docs", machine: null },
    { folder: "/repo/remote", machine: "remote" },
  ]);
});

test("does not persist an incomplete catalog when a legacy directory is unreadable", async () => {
  host.files.set(
    "/app/data/orca-sidebar-top/store.json",
    JSON.stringify({ "projects.saved.v1": '["/repo/legacy"]' }),
  );
  host.files.set("/app/data/orca-workspace-settings/store.json", "{}");
  host.unreadableDirectories.add("/app/data/orca-workspace-settings/");

  await assert.rejects(initializeSharedProjectCatalog(), /Cannot list this folder/);
  assert.equal(host.shared.has(PROJECTS__CATALOG_SHARED_KEY), false);
});

test("registers local and remote projects and removes only the selected host entry", () => {
  registerUserProjects(["/repo/orca"], null);
  registerUserProjects(["C:\\repo\\orca"], "windows-host");

  assert.deepEqual(readUserProjects(), [
    { folder: "/repo/orca", machine: null },
    { folder: "C:\\repo\\orca", machine: "windows-host" },
  ]);
  removeUserProject("C:\\repo\\orca", "windows-host");
  assert.deepEqual(readUserProjects(), [{ folder: "/repo/orca", machine: null }]);
});

test.each([
  ["/repo/orca", "/repo/orca/.worktrees/feature", true],
  ["/repo/orca", "/repo/orcapp", false],
  ["C:\\repo\\orca", "c:/repo/orca/.worktrees/feature", true],
  ["C:\\repo\\orca", "C:\\repo\\other", false],
])("matches project folder boundaries: %s contains %s", (root, path, expected) => {
  assert.equal(projectContainsFolder(root, path), expected);
});

test("tracks only added projects, including worktrees linked outside their folder", () => {
  const repoId = JSON.stringify([null, "/repo/orca/.git"]);
  const spaces = [
    { id: "added", folder: "/repo/orca", machine: null, tabs: [{ id: "tab-added" }] },
    {
      id: "linked",
      folder: "/outside/orca-feature",
      machine: null,
      tabs: [{ id: "tab-linked" }],
    },
    { id: "other", folder: "/repo/other", machine: null, tabs: [{ id: "tab-other" }] },
    { id: "nested", folder: "/repo/orca/other", machine: null, tabs: [{ id: "tab-nested" }] },
  ] as never;
  const panes = [
    { pane: "pane-added", tab: "tab-added" },
    { pane: "pane-linked", tab: "tab-linked" },
    { pane: "pane-other", tab: "tab-other" },
    { pane: "pane-nested", tab: "tab-nested" },
  ] as never;
  const agents = [
    { address: "agent-added", pane: "pane-added", space: "added" },
    { address: "agent-linked", pane: "pane-linked", space: "linked" },
    { address: "agent-other", pane: "pane-other", space: "other" },
    { address: "agent-nested", pane: "pane-nested", space: "nested" },
  ] as never;
  host.shared.set(
    PROJECTS__GIT_SCOPE_KEY,
    JSON.stringify({
      [JSON.stringify([null, "/repo/orca"])]: {
        repo: repoId,
        worktrees: [{ path: "/outside/orca-feature" }],
      },
      [JSON.stringify([null, "/outside/orca-feature"])]: { repo: repoId },
      [JSON.stringify([null, "/repo/orca/other"])]: { repo: "other-repo" },
    }),
  );
  registerUserProjects(["/repo/orca", "/repo/no-spaces"], null);
  const snapshot = projectRuntimeSnapshot(readUserProjects(), spaces, panes, agents);

  assert.deepEqual(
    snapshot.spaces.map((space) => space.id),
    ["added", "linked"],
  );
  assert.deepEqual(
    snapshot.panes.map((pane) => pane.pane),
    ["pane-added", "pane-linked"],
  );
  assert.deepEqual(
    snapshot.agents.map((agent) => agent.address),
    ["agent-added", "agent-linked"],
  );
  assert.deepEqual([...snapshot.repoIds], [repoId]);
});

test("repeated catalog and git scope reads return the identical cached value", () => {
  registerUserProjects(["/repo/orca"], null);
  const projects = readUserProjects();
  assert.equal(readUserProjects(), projects);
  registerUserProjects(["/repo/docs"], null);
  assert.equal(projects.length, 1);
  assert.deepEqual(
    readUserProjects().map((project) => project.folder),
    ["/repo/orca", "/repo/docs"],
  );
  removeUserProject("/repo/orca", null);
  assert.deepEqual(
    readUserProjects().map((project) => project.folder),
    ["/repo/docs"],
  );
  host.shared.set(PROJECTS__GIT_SCOPE_KEY, JSON.stringify({ a: { repo: "r" } }));
  const scope = readProjectGitScope();
  assert.equal(readProjectGitScope(), scope);
  host.shared.set(PROJECTS__GIT_SCOPE_KEY, JSON.stringify({ b: { repo: "s" } }));
  const nextScope = readProjectGitScope();
  assert.notEqual(nextScope, scope);
  assert.deepEqual(Object.keys(nextScope ?? {}), ["b"]);
});

test("default git scope ownership is reused until the scope or projects change", () => {
  registerUserProjects(["/repo/orca"], null);
  host.shared.set(
    PROJECTS__GIT_SCOPE_KEY,
    JSON.stringify({
      [JSON.stringify([null, "/repo/orca"])]: { repo: "repo-1" },
    }),
  );
  const spaces = [{ id: "s1", folder: "/repo/orca", machine: null, tabs: [] }] as never;
  const first = projectRuntimeSnapshot(readUserProjects(), spaces);
  const second = projectRuntimeSnapshot(readUserProjects(), spaces);
  assert.equal(second.repoIds, first.repoIds);
  host.shared.set(
    PROJECTS__GIT_SCOPE_KEY,
    JSON.stringify({
      [JSON.stringify([null, "/repo/orca"])]: { repo: "repo-2" },
    }),
  );
  const third = projectRuntimeSnapshot(readUserProjects(), spaces);
  assert.notEqual(third.repoIds, first.repoIds);
  assert.deepEqual([...third.repoIds], ["repo-2"]);
});

test("an explicitly passed git cache is re-read on every snapshot", () => {
  registerUserProjects(["/repo/orca"], null);
  const gitCache = {
    [JSON.stringify([null, "/repo/orca"])]: { repo: "repo-1", worktrees: [] },
  };
  const spaces = [{ id: "s1", folder: "/repo/orca", machine: null, tabs: [] }] as never;
  const first = projectRuntimeSnapshot(readUserProjects(), spaces, [], [], gitCache);
  gitCache[JSON.stringify([null, "/repo/orca"])] = { repo: "repo-2", worktrees: [] };
  const second = projectRuntimeSnapshot(readUserProjects(), spaces, [], [], gitCache);
  assert.notEqual(second.repoIds, first.repoIds);
  assert.deepEqual([...second.repoIds], ["repo-2"]);
});

test.each([
  ["/repo/orca/", "/repo/orca", 1],
  ["/repo/orca", "/repo/orca/nested", 0],
  ["/repo/orca", "/Repo/orca", 0],
  ["C:\\Repo\\Orca", "c:/repo/orca", 1],
  ["C:\\Repo\\Orca", "/repo/orca", 0],
])("snapshot folder matching is exact after normalization: %s vs %s", (project, folder, count) => {
  const spaces = [{ id: "s1", folder, machine: null, tabs: [] }] as never;
  const snapshot = projectRuntimeSnapshot([{ folder: project, machine: null }], spaces);
  assert.equal(snapshot.spaces.length, count);
});

test("folder containment is separator- and platform-aware", () => {
  assert.equal(projectContainsFolder("/repo", "/repo/src"), true);
  assert.equal(projectContainsFolder("/repo/", "/repo/src/"), true);
  assert.equal(projectContainsFolder("/", "/anything"), true);
  assert.equal(projectContainsFolder("/repo", "/elsewhere"), false);
  assert.equal(projectContainsFolder("/repo", "C:\\repo"), false);
  assert.equal(projectContainsFolder("C:\\Repo", "c:/repo/src"), true);
});
