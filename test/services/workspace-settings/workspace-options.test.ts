import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  hostChoicesOf,
  readProjectChoices,
  rememberProjectFolder,
  toggledVisibleHosts,
} from "../../../src/services/workspace-settings/workspace-options.js";

const store = vi.hoisted(() => new Map<string, string>());

vi.mock("herdr", () => ({ setShared: () => {}, shared: () => undefined }));
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
});

beforeEach(() => store.clear());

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

test("toggling a host hides it, restores the all-hosts state and never hides every host", () => {
  const all = [null, "m1"];
  assert.deepEqual(toggledVisibleHosts("m1", all, null), { visibleWorkspaceHostIds: [null] });
  assert.deepEqual(toggledVisibleHosts("m1", all, [null]), { visibleWorkspaceHostIds: null });
  assert.equal(toggledVisibleHosts(null, all, [null]), null);
});
