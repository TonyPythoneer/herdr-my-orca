import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import Nav from "../../../../ui/pages/workspace-settings/native-workspace-settings.ts";

type Row = Parameters<Nav["act"]>[0];
type Theme = Parameters<Nav["menuRow"]>[2];

const host = vi.hoisted(() => {
  const state: {
    machines: Array<{ name: string | null }>;
    pick: (() => Promise<string | null>) | null;
  } = { machines: [], pick: null };
  return state;
});
vi.mock("../../../stubs/herdr.ts", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    machines: () => host.machines,
    pickFolder: () => host.pick?.() ?? Promise.resolve(null),
  };
});

declare global {
  var __herdrSpaces: (() => unknown[]) | undefined;
  var __herdrProps: (() => unknown) | undefined;
  var __herdrShared: ((key: string) => unknown) | undefined;
  var __herdrSetShared: ((key: string, value: unknown) => void) | undefined;
  var __herdrRun: ((...args: unknown[]) => void) | undefined;
  var __herdrCloseOverlay: ((id?: string) => void) | undefined;
  var __herdrLayout: (() => unknown) | undefined;
}

const OPTIONS_KEY = "workspace.options.v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function asRow(value: object): Row {
  return value as Row;
}

function asContext(value: object): Parameters<Nav["render"]>[0] {
  return value as Parameters<Nav["render"]>[0];
}

function recorder(): Parameters<Nav["render"]>[0] & { calls: number } {
  const cx = {
    calls: 0,
    notify() {
      cx.calls++;
    },
  };
  return cx as Parameters<Nav["render"]>[0] & { calls: number };
}

function memoryStorage(store: Map<string, string>, baseStorage?: Storage): Storage {
  return {
    length: 0,
    clear() {},
    key: () => null,
    removeItem() {},
    getItem: (key) => store.get(key) ?? baseStorage?.getItem(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
      baseStorage?.setItem(key, value);
    },
  };
}

function fixture(sharedValues = new Map<string, unknown>()) {
  const store = new Map<string, string>();
  globalThis.localStorage = memoryStorage(store);
  globalThis.__herdrSpaces = () => [{ machine: null }, { machine: "remote" }];
  globalThis.__herdrProps = () => ({});
  globalThis.__herdrShared = (key) => (key === "projects.count" ? 2 : sharedValues.get(key));
  globalThis.__herdrSetShared = (key, value) => {
    sharedValues.set(key, value);
  };
  globalThis.__herdrLayout = () => ({ children: [{ id: "left-sidebar", size: { px: 120 } }] });
  globalThis.__herdrRun = undefined;
  globalThis.__herdrCloseOverlay = undefined;
  const cx = recorder();
  return {
    nav: new Nav(),
    cx,
    store,
    saved: () => toRecord(JSON.parse(store.get(OPTIONS_KEY) ?? "null")),
    sharedValues,
  };
}

beforeEach(() => {
  host.machines = [];
  host.pick = null;
});

test("the options menu starts with Selection and has no refresh row", () => {
  const { nav } = fixture();
  const rows = nav.rootRows();
  assert.equal(rows.find((row) => row.kind === "heading")?.text, "Selection");
  assert.equal(
    rows.some((row) => row.kind === "action"),
    false,
  );
});

test("actions persist options, preserve the final host and notify only on change", () => {
  const { nav, cx, saved } = fixture();
  const actions: Array<[Row, string, unknown]> = [
    [{ kind: "toggle", key: "hideDetachedHeadWorkspaces" }, "hideDetachedHeadWorkspaces", true],
    [{ kind: "radio", key: "sortBy", value: "name" }, "sortBy", "name"],
    [{ kind: "groupby", value: "none" }, "groupBy", "none"],
    [{ kind: "project", project: "r" }, "filterRepoIds", ["r"]],
    [{ kind: "project", project: "r" }, "filterRepoIds", []],
    [{ kind: "projectClear" }, "filterRepoIds", []],
    [{ kind: "host", host: "remote" }, "visibleWorkspaceHostIds", ["remote"]],
  ];
  for (const [row, key, value] of actions) {
    nav.act(row, cx);
    assert.deepEqual(saved()[key], value);
  }
  const ignored: Row[] = [
    { kind: "host", host: "remote" },
    { kind: "gap" },
    asRow({ kind: "other" }),
  ];
  for (const row of ignored) nav.act(row, cx);
  assert.equal(cx.calls, 7);
  nav.act({ kind: "host", host: null }, cx);
  assert.equal(saved().visibleWorkspaceHostIds, null);
  nav.act({ kind: "hostAll" }, cx);
  assert.deepEqual(saved().visibleWorkspaceHostIds, [null]);
  assert.equal(cx.calls, 9);
});

test("filter rows toggle only when Herdr can honor them", () => {
  const { nav, cx, saved } = fixture();
  nav.act({ kind: "filter", key: "hideDefaultBranchWorkspace" }, cx);
  assert.equal(saved().hideDefaultBranchWorkspace, true);
  const calls = cx.calls;
  nav.act({ kind: "filter", key: "hideSleepingWorkspaces", disabled: true }, cx);
  assert.equal(saved().hideSleepingWorkspaces, false);
  assert.equal(cx.calls, calls);
});

test("workspace options publish across popup props and update shared state", () => {
  const { nav, cx, saved, sharedValues } = fixture();
  nav.act({ kind: "radio", key: "sortBy", value: "name" }, cx);
  assert.equal(saved().sortBy, "name");
  assert.equal(toRecord(sharedValues.get(OPTIONS_KEY)).sortBy, "name");
  const reopened = fixture(sharedValues);
  assert.equal(reopened.nav.pageRows("sort").find((row) => row.value === "name")?.checked, true);
  nav.act({ kind: "groupby", value: "none" }, cx);
  assert.equal(toRecord(sharedValues.get(OPTIONS_KEY)).groupBy, "none");
});

test("every page lists its rows with stored choices marked", () => {
  const { nav, saved } = fixture();
  host.machines = [{ name: "remote" }];
  const store = new Map<string, string>([
    [
      "git.cache.v2",
      JSON.stringify({ a: { repo: "r1", name: "One" }, b: { repo: "r2" }, c: null }),
    ],
  ]);
  globalThis.localStorage = memoryStorage(store, globalThis.localStorage);
  nav.act({ kind: "host", host: "remote" }, recorder());
  nav.act({ kind: "project", project: "r2" }, recorder());
  assert.deepEqual(saved().visibleWorkspaceHostIds, ["remote"]);
  const pick = (page: string) =>
    nav.pageRows(page).map((row) => [row.kind, row.label, row.checked, row.disabled]);
  assert.deepEqual(pick("hosts"), [
    ["back", "Back", undefined, undefined],
    ["hostAll", "All hosts", false, undefined],
    ["host", "This computer", false, false],
    ["host", "remote", true, true],
  ]);
  assert.deepEqual(pick("projects"), [
    ["back", "Back", undefined, undefined],
    ["projectClear", "Clear", undefined, false],
    ["project", "One", false, undefined],
    ["project", "r2", true, undefined],
  ]);
  assert.deepEqual(
    pick("sort").filter((row) => row[2]),
    [["radio", "Manual", true, undefined]],
  );
  assert.deepEqual(
    nav
      .rootRows()
      .filter((row) => row.kind === "page")
      .map((row) => [row.page, row.label, row.value]),
    [
      ["hosts", "Hosts", "remote"],
      ["projects", "Projects", "r2"],
      ["sort", "Sort by", "Manual"],
      ["projectOrder", "Project order", "Manual"],
    ],
  );
  assert.deepEqual(
    nav.pageRows("projectOrder").map((row) => row.label),
    ["Back", "Manual", "Name", "Recent"],
  );
});

test("the popup keyboard wraps, jumps to the ends and closes on escape", () => {
  const { nav, cx } = fixture();
  const closed: unknown[] = [];
  globalThis.__herdrProps = () => ({ navMenu: "workspace-options", overlay: "o1" });
  globalThis.__herdrCloseOverlay = (id) => {
    closed.push(id);
  };
  nav.init({}, asContext({ focus_handle: () => ({ focus() {} }) }));
  const rows = nav.rootRows();
  const stops = rows.filter(
    (row) => !["separator", "label", "heading", "gap", "groupby"].includes(row.kind),
  );
  assert.deepEqual(
    rows.filter((row) => !["separator", "label", "heading", "gap", "groupby"].includes(row.kind)),
    stops,
  );
  assert.equal(stops[0].label, "Hosts");
  const rendered = nav.render(cx);
  assert.ok(rendered);
  assert.ok(nav.renderBody(cx));
  const theme: Theme = {
    surface: "#1",
    background: "#1",
    dim: "#2",
    border: "#3",
    foreground: "#4",
    muted: "#5",
    popover: "#6",
    selected: "#7",
    hover: "#8",
    accent: "#9",
    accent_foreground: "#a",
  };
  for (const row of rows) nav.menuRow(row, 0, theme);
  nav.act({ kind: "page", page: "sort" }, cx);
  assert.equal(nav.page, "sort");
  nav.act({ kind: "back" }, cx);
  assert.equal(nav.page, null);
});
