import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  hostChoicesOf,
  openWorkspaceForProjectFolder,
  pickAndOpenWorkspaceForProjectFolder,
  readProjectChoices,
  rememberProjectFolder,
  toggledVisibleHosts,
  workspaceHostChoices,
  workspaceMachineCount,
} from "../../../../src/services/workspace-settings/workspace-options.js";

const store = vi.hoisted(() => new Map<string, string>());
const actions = vi.hoisted(() => [] as unknown[][]);
const inventory = vi.hoisted(() => ({
  spaces: [] as Array<{ machine?: string | null }>,
  machines: [] as Array<{ name?: string | null }>,
  folder: null as string | null,
}));

vi.mock("herdr", () => ({
  machines: () => inventory.machines,
  pickFolder: () => Promise.resolve(inventory.folder),
  run: (...args: unknown[]) => actions.push(args),
  setShared: () => {},
  shared: () => undefined,
  spaces: () => inventory.spaces,
}));
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
});

beforeEach(() => {
  store.clear();
  actions.length = 0;
  inventory.spaces = [];
  inventory.machines = [];
  inventory.folder = null;
});

test("project choices come from the git cache and skip entries without a repo", () => {
  store.set(
    "git.cache.v2",
    JSON.stringify({ a: { repo: "r1", name: "One" }, b: { repo: "r2" }, c: null, d: {} }),
  );
  assert.deepEqual(readProjectChoices(), [
    { id: "r1", label: "One" },
    { id: "r2", label: "r2" },
  ]);
});

test("unreadable git cache gives no choices", () => {
  store.set("git.cache.v2", "{");
  assert.deepEqual(readProjectChoices(), []);
});

test("a folder is remembered once and a corrupt saved list is replaced", () => {
  rememberProjectFolder("/a");
  rememberProjectFolder("/a");
  assert.equal(store.get("projects.saved.v1"), '["/a"]');
  store.set("projects.saved.v1", "nope");
  rememberProjectFolder("/b");
  assert.equal(store.get("projects.saved.v1"), '["/b"]');
});

test("opening a workspace from a project folder remembers it before creating the space", () => {
  openWorkspaceForProjectFolder("/project");
  assert.equal(store.get("projects.saved.v1"), '["/project"]');
  assert.deepEqual(actions, [["space.new", { folder: "/project" }]]);
});

test("picking a project folder delegates persistence and workspace creation", async () => {
  inventory.folder = "/project";
  await pickAndOpenWorkspaceForProjectFolder();

  assert.equal(store.get("projects.saved.v1"), '["/project"]');
  assert.deepEqual(actions, [["space.new", { folder: "/project" }]]);
});

test("cancelling the project folder picker has no workspace side effects", async () => {
  await pickAndOpenWorkspaceForProjectFolder();

  assert.equal(store.has("projects.saved.v1"), false);
  assert.deepEqual(actions, []);
});

test("host choices merge workspace and machine hosts with this computer first seen", () => {
  assert.deepEqual(
    hostChoicesOf([{ machine: null }, { machine: "m1" }], [{ name: "m1" }, { name: "m2" }]),
    [
      { id: null, label: "This computer" },
      { id: "m1", label: "m1" },
      { id: "m2", label: "m2" },
    ],
  );
});

test("workspace host discovery reads the host inventory through the service", () => {
  inventory.spaces = [{ machine: null }, { machine: "remote" }];
  inventory.machines = [{ name: "remote" }, { name: "other" }];
  assert.deepEqual(workspaceHostChoices(), [
    { id: null, label: "This computer" },
    { id: "remote", label: "remote" },
    { id: "other", label: "other" },
  ]);
  assert.equal(workspaceMachineCount(), 2);
});

test("toggling a host hides it, restores the all-hosts state and never hides every host", () => {
  const all = [null, "m1"];
  assert.deepEqual(toggledVisibleHosts("m1", all, null), { visibleWorkspaceHostIds: [null] });
  assert.deepEqual(toggledVisibleHosts("m1", all, [null]), { visibleWorkspaceHostIds: null });
  assert.equal(toggledVisibleHosts(null, all, [null]), null);
});
