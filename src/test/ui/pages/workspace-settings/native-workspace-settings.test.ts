import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { callsOf as kitCallsOf } from "@/test/stubs/gpui-kit";
import { callsOf as baseCallsOf } from "@/test/stubs/gpui-base";
import { PROJECTS__CATALOG_SHARED_KEY } from "@/config/system-settings/projects-policy";
import {
  SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY,
  SIDEBAR_PROJECTS_ACTIVITY_KEY,
  SIDEBAR_PROJECTS_COUNT_KEY,
  SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY,
} from "@/stores/workspace/options";
import { readUserProjects } from "@/stores/workspace/project-catalog";
import {
  WORKSPACE_OPTIONS__OPTION_ID_PREFIX,
  WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID_PREFIX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_CANCEL_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX,
  WORKSPACE_SETTINGS__BROWSE_CANCEL_ID,
  WORKSPACE_SETTINGS__BROWSE_FORM_ID,
  WORKSPACE_SETTINGS__BROWSE_PATH_INPUT_ID,
  WORKSPACE_SETTINGS__BROWSE_SUBMIT_ID,
  WORKSPACE_SETTINGS__CLONE_CANCEL_ID,
  WORKSPACE_SETTINGS__CLONE_DEST_INPUT_ID,
  WORKSPACE_SETTINGS__CLONE_FORM_ID,
  WORKSPACE_SETTINGS__CLONE_SUBMIT_ID,
  WORKSPACE_SETTINGS__CLONE_URL_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_CANCEL_ID,
  WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID,
  WORKSPACE_SETTINGS__CREATE_DEST_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_FORM_ID,
  WORKSPACE_SETTINGS__CREATE_NAME_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_SUBMIT_ID,
  WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX,
  WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID,
  WORKSPACE_SETTINGS__PROJECT_FILTER_INPUT_ID,
  WORKSPACE_SETTINGS__REMOVE_PROJECT_FILTER_ID_PREFIX,
  WORKSPACE_SETTINGS__TOGGLE_ACTIVITY_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_PROJECTS_SECTION_BUTTON_ID,
} from "@/config/definitions/ui-ids/workspace-settings-ids";
import Nav from "@/ui/pages/workspace-settings/native-workspace-settings";

type Ctx = Parameters<Nav["render"]>[0];
type Theme = Parameters<Nav["menuRow"]>[2];
type Row = Parameters<Nav["menuRow"]>[0];
type ClickHandler = (event: unknown, cx: Ctx) => void;
type KeyHandler = (event: { key: string }, cx: Ctx) => void;
type HoverHandler = (on: boolean, cx: Ctx) => void;
type MouseDownHandler = (event: {
  bounds: { x: number; y: number; width: number; height: number };
}) => void;
type InputControl = {
  value(): string;
  set_value(value: string): void;
  emit(event: "change" | "submit" | "focus" | "blur"): void;
};
type Review = Parameters<Nav["addProjectReviewView"]>[0];
type Hooks = {
  __herdrProps?: () => unknown;
  __herdrShared?: (key: string) => unknown;
  __herdrSetShared?: (key: string, value: unknown) => void;
  __herdrLayout?: () => unknown;
  __herdrTheme?: () => Record<string, string>;
  __herdrRun?: (...args: unknown[]) => void;
  __herdrCloseOverlay?: (id?: unknown) => void;
  __herdrOpenOverlay?: (spec: unknown) => string;
  __herdrSpaces?: () => unknown[];
  __herdrWindow?: () => { platform: "linux" | "macos" | "windows"; active?: boolean } | null;
};
type TestCx = {
  count: number;
  focused: number;
  tasks: Promise<void>[];
  notify(): void;
  focus_handle(): { focus(): void };
  stop_propagation(): void;
  spawn(task: (cx: Ctx) => Promise<void>): void;
};
type Internal = Record<string, (...args: unknown[]) => unknown>;

const host = vi.hoisted(() => ({
  machines: [] as Array<{ name: string | null }>,
  pick: null as null | ((options?: unknown) => Promise<string | null>),
  exec: null as
    | null
    | ((
        command: string,
        args?: string[],
        options?: { cwd?: string; on?: string | null },
      ) => Promise<{ code: number; stdout?: string; stderr?: string }>),
}));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    exec: (command: string, args: string[] = [], options?: { cwd?: string; on?: string | null }) =>
      host.exec?.(command, args, options) ?? Promise.resolve({ code: 0, stdout: "", stderr: "" }),
    machines: () => host.machines,
    pickFolder: (options?: unknown) => host.pick?.(options) ?? Promise.resolve(null),
  };
});

const hooks = globalThis as unknown as Hooks;
const OPTIONS_KEY = "workspace.options.v1";
const NON_NAV = new Set(["separator", "label", "heading", "gap", "groupby"]);
const TOKENS = [
  "surface",
  "background",
  "dim",
  "border",
  "foreground",
  "muted",
  "popover",
  "selected",
  "hover",
  "accent",
  "accent_foreground",
];
const navTheme: Theme = {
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

let store: Map<string, string>;
let sharedValues: Map<string, unknown>;
let opened: unknown[];
let closed: unknown[];
let ran: unknown[][];

function storageOf(values: Map<string, string>, base?: Storage): Storage {
  return {
    length: 0,
    clear() {
      values.clear();
    },
    key: () => null,
    removeItem(key: string) {
      values.delete(key);
    },
    getItem: (key: string) => values.get(key) ?? base?.getItem(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
      base?.setItem(key, value);
    },
  };
}

function themeWith(overrides: Record<string, string> = {}): Record<string, string> {
  return Object.fromEntries([
    ...TOKENS.map((token) => [token, "token(" + token + ")"]),
    ...Object.entries(overrides),
  ]);
}

function contextOf(): TestCx {
  const cx: TestCx = {
    count: 0,
    focused: 0,
    tasks: [],
    notify() {
      cx.count++;
    },
    focus_handle() {
      return {
        focus() {
          cx.focused++;
        },
      };
    },
    stop_propagation() {},
    spawn(task: (cx: Ctx) => Promise<void>) {
      cx.tasks.push(task(cx as unknown as Ctx));
    },
  };
  return cx;
}

function asCtx(cx: TestCx): Ctx {
  return cx as unknown as Ctx;
}
function internals(nav: Nav): Internal {
  return nav as unknown as Internal;
}
function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function allCalls(node: object): unknown[][] {
  return [...kitCallsOf(node), ...baseCallsOf(node)];
}

function nodesOf(root: object): object[] {
  const nodes: object[] = [root];
  for (let i = 0; i < nodes.length; i++)
    for (const [, args] of allCalls(nodes[i] as object))
      for (const arg of args.flat()) if (isObject(arg) && !nodes.includes(arg)) nodes.push(arg);
  return nodes;
}

function calls(root: object, name: string): unknown[][] {
  return nodesOf(root)
    .flatMap((node) => allCalls(node))
    .filter(([method]) => method === name)
    .map(([, args]) => args);
}

function ownHandler(node: object, name: string): unknown {
  return allCalls(node).find(([method]) => method === name)?.[1][0];
}

function clickOf(node: object): ClickHandler {
  const handler = ownHandler(node, "on_click");
  assert.equal(typeof handler, "function");
  return handler as ClickHandler;
}

function keyOf(node: object): KeyHandler {
  const handler = ownHandler(node, "on_key_down");
  assert.equal(typeof handler, "function");
  return handler as KeyHandler;
}

function hoverOf(node: object): HoverHandler {
  const handler = ownHandler(node, "on_hover");
  assert.equal(typeof handler, "function");
  return handler as HoverHandler;
}

function mouseDownOf(node: object): MouseDownHandler {
  const handler = allCalls(node).find(([method]) => method === "on_mouse_down")?.[1][1];
  assert.equal(typeof handler, "function");
  return handler as MouseDownHandler;
}

function nodeWith(root: object, method: string, value?: unknown): object {
  const found = nodesOf(root).find((node) =>
    allCalls(node).some(
      ([name, args]) => name === method && (value === undefined || args[0] === value),
    ),
  );
  assert.ok(found);
  return found;
}

function strings(root: object): string[] {
  return nodesOf(root).flatMap((node) =>
    allCalls(node).flatMap(([, args]) =>
      args.filter((arg): arg is string => typeof arg === "string"),
    ),
  );
}

function savedOptions(): Record<string, unknown> {
  return JSON.parse(store.get(OPTIONS_KEY) ?? "{}") as Record<string, unknown>;
}
function seedProjects(projects: Record<string, { repo?: string; name?: string } | null>): void {
  store.set("git.cache.v2", JSON.stringify(projects));
}
function setOptions(patch: Record<string, unknown>): void {
  store.set(OPTIONS_KEY, JSON.stringify(patch));
  sharedValues.set(OPTIONS_KEY, patch);
}

function start(
  props: Record<string, unknown> = {},
  cx: TestCx = contextOf(),
): { nav: Nav; cx: TestCx } {
  hooks.__herdrProps = () => props;
  const nav = new Nav();
  nav.init({}, asCtx(cx));
  return { nav, cx };
}

function inputOf(
  nav: Nav,
  field: "projectQuery" | "urlInput" | "destInput" | "nameInput",
): InputControl {
  return nav[field] as unknown as InputControl;
}

function navRows(rows: Row[]): Row[] {
  return rows.filter((row) => !NON_NAV.has(row.kind) && !row.disabled);
}
function optionsState(nav: Nav): { rows: Row[]; nav: Row[] } {
  const rows = nav.page ? nav.pageRows(nav.page) : nav.rootRows();
  return { rows, nav: navRows(rows) };
}

function pressOption(nav: Nav, key: string, cx: TestCx): void {
  const state = optionsState(nav);
  nav.optionsKey({ key }, asCtx(cx), state.rows, state.nav);
}

function reviewOf(overrides: Partial<Review> = {}): Review {
  return {
    folder: "/git",
    host: null,
    repositories: [
      { path: "/git/orca", name: "orca", depth: 1 },
      { path: "/git/tooling", name: "tooling", depth: 1 },
    ],
    truncated: false,
    ...overrides,
  };
}

beforeEach(() => {
  store = new Map();
  sharedValues = new Map<string, unknown>([
    ["left-sidebar.openPx", 200],
    [PROJECTS__CATALOG_SHARED_KEY, []],
  ]);
  opened = [];
  closed = [];
  ran = [];
  host.machines = [];
  host.pick = null;
  host.exec = null;
  globalThis.localStorage = storageOf(store);
  hooks.__herdrProps = () => ({});
  hooks.__herdrShared = (key) => sharedValues.get(key);
  hooks.__herdrSetShared = (key, value) => {
    sharedValues.set(key, value);
  };
  hooks.__herdrLayout = () => ({ children: [{ id: "left-sidebar", size: { px: 120 } }] });
  hooks.__herdrTheme = () => themeWith();
  hooks.__herdrRun = (...args) => {
    ran.push(args);
  };
  hooks.__herdrCloseOverlay = (id) => {
    closed.push(id);
  };
  hooks.__herdrOpenOverlay = (spec) => {
    opened.push(spec);
    return "overlay-test";
  };
  hooks.__herdrSpaces = () => [];
  hooks.__herdrWindow = () => ({ platform: "linux" });
});

test("render draws the sidebar cover, search trigger and shared width", () => {
  const { nav, cx } = start({});
  const frame = nav.render(asCtx(cx));
  assert.deepEqual(calls(frame, "w")[0], [200]);
  const search = nodeWith(frame, "accessibility_label", "Search worktrees");
  clickOf(search)({}, asCtx(cx));
  assert.deepEqual(ran, [["mod.open", { name: "picker" }]]);
  sharedValues.delete("left-sidebar.openPx");
  assert.deepEqual(calls(nav.render(asCtx(cx)), "overflow_hidden"), []);
});

test("the sidebar cover uses a computed alpha only for hex surfaces", () => {
  hooks.__herdrTheme = () => themeWith({ surface: "rgb(1 2 3)" });
  const plain = new Nav().render(asCtx(contextOf()));
  assert.equal(calls(nodeWith(plain, "absolute"), "bg")[0]?.[0], "rgb(1 2 3)");
  hooks.__herdrTheme = () => themeWith({ surface: "#102030" });
  const hex = new Nav().render(asCtx(contextOf()));
  assert.equal(calls(nodeWith(hex, "absolute"), "bg")[0]?.[0], "#10203078");
  hooks.__herdrLayout = () => ({ children: [{ id: "left-sidebar", size: { px: 200 } }] });
  assert.deepEqual(calls(new Nav().render(asCtx(contextOf())), "overflow_hidden"), []);
});

test("projects header toggles activity, section collapse and all-project state", () => {
  sharedValues.set(SIDEBAR_PROJECTS_COUNT_KEY, 3);
  sharedValues.set(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, true);
  hooks.__herdrWindow = () => ({ platform: "linux", active: true });
  const { nav, cx } = start({});
  const header = nav.projectsHeader(navTheme);
  hoverOf(header)(true, asCtx(cx));
  assert.equal(cx.count, 1);
  hoverOf(header)(true, asCtx(cx));
  assert.equal(cx.count, 1);
  hoverOf(header)(false, asCtx(cx));
  assert.equal(cx.count, 2);
  nav.headerHover = true;
  let body = nav.renderBody(asCtx(cx));
  assert.ok(strings(body).includes("Collapse Projects"));
  clickOf(nodeWith(body, "id", WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID))({}, asCtx(cx));
  assert.ok(String(ran[0]?.[0]).endsWith(".expand-all"));
  sharedValues.set(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, false);
  body = nav.renderBody(asCtx(cx));
  clickOf(nodeWith(body, "id", WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID))({}, asCtx(cx));
  assert.ok(String(ran[1]?.[0]).endsWith(".collapse-all"));
  clickOf(nodeWith(body, "accessibility_label", "Collapse Projects"))({}, asCtx(cx));
  assert.equal(sharedValues.get(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY), true);
  body = nav.renderBody(asCtx(cx));
  assert.ok(strings(body).includes("Expand Projects"));
  clickOf(nodeWith(body, "accessibility_label", "Expand Projects"))({}, asCtx(cx));
  body = nav.renderBody(asCtx(cx));
  clickOf(nodeWith(body, "accessibility_label", "View activity"))({}, asCtx(cx));
  assert.equal(sharedValues.get(SIDEBAR_PROJECTS_ACTIVITY_KEY), true);
  body = nav.renderBody(asCtx(cx));
  assert.ok(strings(body).includes("Activity"));
  assert.equal(calls(body, "accessibility_label").flat().includes("Workspace options"), false);
  clickOf(nodeWith(body, "accessibility_label", "Turn off activity view"))({}, asCtx(cx));
  setOptions({ groupBy: "none" });
  nav.headerHover = true;
  body = nav.renderBody(asCtx(cx));
  assert.ok(strings(body).includes("Workspaces"));
  assert.equal(calls(body, "accessibility_label").flat().includes("Collapse Projects"), false);
});

test("options and add buttons open overlays and report active filters", () => {
  const { nav, cx } = start({});
  setOptions({ hideSleepingWorkspaces: true, hideDetachedHeadWorkspaces: true });
  let body = nav.renderBody(asCtx(cx));
  const options = nodeWith(body, "id", WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID);
  assert.deepEqual(calls(options, "tooltip")[0], ["Workspace options (2 filters)"]);
  clickOf(options)({}, asCtx(cx));
  assert.deepEqual((opened[0] as { props: unknown }).props, { navMenu: "workspace-options" });
  setOptions({
    hideSleepingWorkspaces: true,
    alwaysShowDefaultBranchWorkspace: false,
    hideDefaultBranchWorkspace: true,
    hideAutomationGeneratedWorkspaces: true,
    hideCliCreatedWorkspaces: true,
    hideWorkspacesFromOtherDevices: true,
    hideDetachedHeadWorkspaces: true,
    visibleWorkspaceHostIds: [null],
    filterRepoIds: ["a", "b"],
  });
  body = nav.renderBody(asCtx(cx));
  assert.ok(strings(body).includes("9+"));
  assert.deepEqual(
    calls(nodeWith(body, "id", WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID), "tooltip")[0],
    ["Workspace options (10 filters)"],
  );
  setOptions({});
  body = nav.renderBody(asCtx(cx));
  assert.deepEqual(
    calls(nodeWith(body, "id", WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID), "tooltip")[0],
    ["Workspace options"],
  );
  const add = nodeWith(body, "id", WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID);
  clickOf(add)({}, asCtx(cx));
  assert.equal((opened.at(-1) as { at: string }).at, "pointer");
  mouseDownOf(add)({ bounds: { x: 10, y: 20, width: 30, height: 40 } });
  clickOf(add)({}, asCtx(cx));
  assert.deepEqual((opened.at(-1) as { at: unknown }).at, { x: 10, y: 64 });
});

test("root options rows expose selection, group, sort and filter sections", () => {
  host.machines = [{ name: "remote" }, { name: "other" }];
  seedProjects({ a: { repo: "/a", name: "Alpha" }, b: { repo: "/b", name: "Beta" } });
  setOptions({ groupBy: "repo", sortBy: "manual", filterRepoIds: ["/a"] });
  const { nav, cx } = start({ navMenu: "workspace-options", overlay: "opt-1" });
  const rows = nav.rootRows();
  assert.ok(rows.some((row) => row.kind === "projectClear"));
  assert.deepEqual(
    rows.filter((row) => row.kind === "page").map((row) => row.page),
    ["hosts", "projects", "sort", "projectOrder"],
  );
  const view = nav.render(asCtx(cx));
  assert.ok(strings(view).includes("All hosts ›"));
  assert.ok(strings(view).includes("Alpha ›"));
  clickOf(nodeWith(view, "id", `${WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX}none`))({}, asCtx(cx));
  assert.equal(savedOptions().groupBy, "none");
  assert.equal((sharedValues.get(OPTIONS_KEY) as Record<string, unknown>).groupBy, "none");
  clickOf(nodeWith(view, "accessibility_label", "Hide default branch"))({}, asCtx(cx));
  assert.equal(savedOptions().hideDefaultBranchWorkspace, true);
  assert.equal(
    ownHandler(nodeWith(view, "accessibility_label", "Hide sleeping"), "on_click"),
    undefined,
  );
  clickOf(nodeWith(view, "accessibility_label", "Clear project filter"))({}, asCtx(cx));
  assert.deepEqual(savedOptions().filterRepoIds, []);
});

test("root rows summarize every host and project selection state", () => {
  hooks.__herdrSpaces = () => [{ machine: null }];
  host.machines = [{ name: "remote" }, { name: "other" }];
  seedProjects({ a: { repo: "/a", name: "Alpha" }, b: { repo: "/b", name: "Beta" } });
  const { nav } = start({});
  const hostValue = () => nav.rootRows().find((row) => row.page === "hosts")?.value;
  const projectValue = () =>
    nav.rootRows().find((row) => row.kind === "page" && row.page === "projects")?.value;
  setOptions({ visibleWorkspaceHostIds: null, filterRepoIds: [] });
  assert.equal(hostValue(), "All hosts");
  assert.equal(projectValue(), "All projects");
  setOptions({ visibleWorkspaceHostIds: [null] });
  assert.equal(hostValue(), "This computer");
  setOptions({ visibleWorkspaceHostIds: [null, "remote"] });
  assert.equal(hostValue(), "2 hosts");
  setOptions({ visibleWorkspaceHostIds: [] });
  assert.equal(hostValue(), "Hosts");
  setOptions({ filterRepoIds: ["/a"] });
  assert.equal(projectValue(), "Alpha");
  setOptions({ filterRepoIds: ["/a", "/b"] });
  assert.equal(projectValue(), "2 projects");
  host.machines = [];
  setOptions({ filterRepoIds: [] });
  assert.equal(
    nav.rootRows().some((row) => row.page === "hosts"),
    false,
  );
  assert.ok(nav.rootRows().some((row) => row.kind === "groupby"));
});

test("options keyboard navigation moves, opens pages and persists choices", () => {
  host.machines = [{ name: "remote" }];
  const { nav, cx } = start({ navMenu: "workspace-options", overlay: "opt-1" });
  pressOption(nav, "home", cx);
  assert.deepEqual(optionsState(nav).rows[nav.at], optionsState(nav).nav[0]);
  pressOption(nav, "end", cx);
  const last = optionsState(nav).nav.at(-1);
  assert.deepEqual(optionsState(nav).rows[nav.at], last);
  pressOption(nav, "up", cx);
  pressOption(nav, "down", cx);
  const before = cx.count;
  pressOption(nav, "x", cx);
  assert.equal(cx.count, before);
  const state = optionsState(nav);
  nav.at = state.rows.indexOf(state.rows.find((row) => row.page === "sort") as Row);
  pressOption(nav, "right", cx);
  assert.equal(nav.page, "sort");
  assert.equal(nav.at, -1);
  const sortRows = nav.pageRows("sort");
  nav.at = sortRows.findIndex((row) => row.kind === "radio" && row.value === "name");
  pressOption(nav, "enter", cx);
  assert.equal(savedOptions().sortBy, "name");
  nav.at = sortRows.findIndex((row) => row.kind === "radio" && row.value === "recent");
  pressOption(nav, "space", cx);
  assert.equal(savedOptions().sortBy, "recent");
  pressOption(nav, "left", cx);
  assert.equal(nav.page, null);
  pressOption(nav, "escape", cx);
  assert.deepEqual(closed, ["opt-1"]);
  nav.page = "sort";
  pressOption(nav, "escape", cx);
  assert.equal(nav.page, null);
  assert.equal(closed.length, 1);
});

test("optionsView, nextOption and page helpers cover every branch", () => {
  const { nav, cx } = start({ navMenu: "workspace-options", overlay: "opt-1" });
  nav.page = "projects";
  nav.openProjectFilter(asCtx(cx));
  assert.ok(nav.renderBody(asCtx(cx)));
  const rows = nav.rootRows();
  assert.equal(nav.nextOption("home", rows, rows[0]), rows[0]);
  assert.equal(nav.nextOption("end", rows, rows[0]), rows.at(-1));
  assert.equal(nav.nextOption("down", rows, {} as Row), rows[1]);
  nav.openHighlightedPage(
    rows.find((row) => row.kind === "page"),
    asCtx(cx),
  );
  assert.ok(nav.page);
  nav.openHighlightedPage(
    rows.find((row) => row.kind !== "page"),
    asCtx(cx),
  );
  nav.optionsBack({ key: "left" });
  assert.equal(nav.page, null);
  nav.optionsBack({ key: "left" });
  assert.deepEqual(closed, []);
  nav.showOptionsPage("sort", asCtx(cx));
  assert.equal(nav.page, "sort");
  nav.showOptionsPage(null, asCtx(cx));
  assert.equal(nav.page, null);
  nav.showOptionsPage("projects", asCtx(cx));
  assert.ok(nav.projectQuery);
  const internal = internals(nav);
  assert.equal(internal.nextOption("up", [], rows[0]), undefined);
});

test("pages render hosts, projects and choice radio rows", () => {
  hooks.__herdrSpaces = () => [{ machine: null }];
  host.machines = [{ name: "remote" }];
  seedProjects({ a: { repo: "/a", name: "Alpha" } });
  setOptions({
    visibleWorkspaceHostIds: [null],
    filterRepoIds: ["/a"],
    sortBy: "name",
    projectOrderBy: "recent",
  });
  const { nav, cx } = start({ navMenu: "workspace-options" });
  let rows = nav.pageRows("hosts");
  assert.deepEqual(
    rows.map((row) => [row.kind, row.label, row.checked, row.disabled]),
    [
      ["back", "Back", undefined, undefined],
      ["hostAll", "All hosts", false, undefined],
      ["host", "This computer", true, true],
      ["host", "remote", false, false],
    ],
  );
  const hostRow = (host: string | null) =>
    nav.pageRows("hosts").find((row) => row.kind === "host" && row.host === host) as Row;
  const allHostsRow = () => nav.pageRows("hosts").find((row) => row.kind === "hostAll") as Row;
  setOptions({ visibleWorkspaceHostIds: [null] });
  nav.act(hostRow("remote"), asCtx(cx));
  assert.equal(savedOptions().visibleWorkspaceHostIds, null);
  setOptions({ visibleWorkspaceHostIds: null });
  nav.act(hostRow("remote"), asCtx(cx));
  assert.deepEqual(savedOptions().visibleWorkspaceHostIds, ["remote"]);
  setOptions({ visibleWorkspaceHostIds: null });
  nav.act(allHostsRow(), asCtx(cx));
  assert.deepEqual(savedOptions().visibleWorkspaceHostIds, [null]);
  setOptions({ visibleWorkspaceHostIds: [null] });
  nav.act(allHostsRow(), asCtx(cx));
  assert.equal(savedOptions().visibleWorkspaceHostIds, null);
  setOptions({ visibleWorkspaceHostIds: ["remote"] });
  nav.act(hostRow(null), asCtx(cx));
  assert.equal(savedOptions().visibleWorkspaceHostIds, null);
  setOptions({ visibleWorkspaceHostIds: ["remote", null] });
  nav.act(hostRow(null), asCtx(cx));
  assert.deepEqual(savedOptions().visibleWorkspaceHostIds, ["remote"]);
  rows = nav.pageRows("projects");
  assert.equal(rows.find((row) => row.kind === "projectClear")?.disabled, true);
  nav.act(rows.find((row) => row.kind === "project") as Row, asCtx(cx));
  assert.deepEqual(savedOptions().filterRepoIds, ["/a"]);
  rows = nav.pageRows("projects");
  assert.equal(rows.find((row) => row.kind === "projectClear")?.disabled, false);
  nav.act(rows.find((row) => row.kind === "projectClear") as Row, asCtx(cx));
  assert.deepEqual(savedOptions().filterRepoIds, []);
  setOptions({ sortBy: "name", projectOrderBy: "recent", filterRepoIds: [] });
  assert.equal(nav.pageRows("sort").find((row) => row.checked)?.label, "Name");
  assert.equal(nav.pageRows("projectOrder").find((row) => row.checked)?.label, "Recent");
  assert.deepEqual(
    nav.pageRows("unknown").map((row) => row.kind),
    ["back", "radio", "radio", "radio"],
  );
});

test("workspace options sync across shared state and legacy keys migrate", () => {
  sharedValues.set("projects.allCollapsed", true);
  sharedValues.set("projects.count", 4);
  const { nav, cx } = start({ navMenu: "workspace-options" });
  assert.equal(sharedValues.get(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY), true);
  assert.equal(sharedValues.get(SIDEBAR_PROJECTS_COUNT_KEY), 4);
  nav.act({ kind: "toggle", key: "hideDetachedHeadWorkspaces" }, asCtx(cx));
  assert.equal(
    (sharedValues.get(OPTIONS_KEY) as Record<string, unknown>).hideDetachedHeadWorkspaces,
    true,
  );
  store.delete(OPTIONS_KEY);
  const reopened = new Nav();
  reopened.init({}, asCtx(contextOf()));
  assert.ok(
    reopened
      .rootRows()
      .some((row) => row.kind === "filter" && row.key === "hideDetachedHeadWorkspaces"),
  );
});

test("project filter searches, selects, removes and handles backspace", () => {
  seedProjects({
    a: { repo: "/a", name: "Alpha" },
    b: { repo: "/b", name: "Beta" },
    c: { repo: "/c", name: "Gamma" },
  });
  setOptions({ filterRepoIds: [] });
  const { nav, cx } = start({ navMenu: "workspace-options", overlay: "opt-1" });
  nav.openProjectFilter(asCtx(cx));
  inputOf(nav, "projectQuery").emit("change");
  assert.equal(nav.at, 0);
  inputOf(nav, "projectQuery").emit("submit");
  assert.deepEqual(savedOptions().filterRepoIds, ["/a"]);
  let view = nav.projectFilterView(navTheme);
  assert.ok(strings(view).includes("Projects · 1"));
  const remove = nodeWith(
    view,
    "id",
    `${WORKSPACE_SETTINGS__REMOVE_PROJECT_FILTER_ID_PREFIX}${encodeURIComponent("/a")}`,
  );
  clickOf(remove)({}, asCtx(cx));
  assert.deepEqual(savedOptions().filterRepoIds, []);
  inputOf(nav, "projectQuery").set_value("beta");
  nav.selectProjectFilter(asCtx(cx));
  assert.deepEqual(savedOptions().filterRepoIds, ["/b"]);
  nav.selectProjectFilter(asCtx(cx), "/b");
  assert.deepEqual(savedOptions().filterRepoIds, ["/b"]);
  inputOf(nav, "projectQuery").set_value("zeta");
  view = nav.projectFilterView(navTheme);
  assert.ok(strings(view).includes("No unselected projects match"));
  const input = nodeWith(view, "id", WORKSPACE_SETTINGS__PROJECT_FILTER_INPUT_ID);
  inputOf(nav, "projectQuery").set_value("x");
  keyOf(input)({ key: "backspace" }, asCtx(cx));
  assert.deepEqual(savedOptions().filterRepoIds, ["/b"]);
  inputOf(nav, "projectQuery").set_value("");
  keyOf(input)({ key: "backspace" }, asCtx(cx));
  assert.deepEqual(savedOptions().filterRepoIds, []);
  keyOf(input)({ key: "x" }, asCtx(cx));
  nav.page = "projects";
  nav.projectQuery = undefined;
  assert.ok(nav.renderBody(asCtx(cx)));
});

test("available projects rank label matches over id matches", () => {
  seedProjects({ a: { repo: "/repo-a", name: "Zulu" }, b: { repo: "/repo-b", name: "Alpha" } });
  setOptions({ filterRepoIds: [] });
  const { nav, cx } = start({ navMenu: "workspace-options" });
  nav.openProjectFilter(asCtx(cx));
  inputOf(nav, "projectQuery").set_value("repo");
  assert.deepEqual(
    nav.availableProjects().map((project) => project.id),
    ["/repo-a", "/repo-b"],
  );
  inputOf(nav, "projectQuery").set_value("zulu");
  assert.deepEqual(
    nav.availableProjects().map((project) => project.id),
    ["/repo-a"],
  );
  inputOf(nav, "projectQuery").set_value("zzz");
  assert.deepEqual(nav.availableProjects(), []);
  nav.projectFilterKey({ key: "left" }, asCtx(cx));
  assert.equal(nav.projectQuery?.value(), "zzz");
  inputOf(nav, "projectQuery").set_value("");
  nav.projectFilterKey({ key: "down" }, asCtx(cx));
  nav.projectFilterKey({ key: "up" }, asCtx(cx));
  nav.projectFilterKey({ key: "x" }, asCtx(cx));
  nav.projectFilterKey({ key: "left" }, asCtx(cx));
  assert.equal(nav.page, null);
  assert.equal(nav.projectQuery, undefined);
  nav.openProjectFilter(asCtx(cx));
  nav.projectFilterKey({ key: "escape" }, asCtx(cx));
  assert.equal(nav.page, null);
});

test("project filters render both empty messages and a zero heading", () => {
  seedProjects({ a: { repo: "/a", name: "Alpha" } });
  setOptions({ filterRepoIds: [] });
  const { nav, cx } = start({ navMenu: "workspace-options" });
  nav.openProjectFilter(asCtx(cx));
  inputOf(nav, "projectQuery").set_value("nope");
  let view = nav.projectFilterView(navTheme);
  assert.ok(strings(view).includes("No projects match"));
  assert.ok(strings(view).includes("Projects"));
  inputOf(nav, "projectQuery").set_value("/a");
  nav.selectProjectFilter(asCtx(cx));
  nav.openProjectFilter(asCtx(cx));
  view = nav.projectFilterView(navTheme);
  assert.ok(strings(view).includes("Projects · 1"));
  assert.ok(strings(view).includes("No unselected projects match"));
  assert.ok(strings(view).includes("Clear"));
});

test("add-project menu switches hosts, hovers rows and opens each action", () => {
  host.machines = [{ name: "remote" }];
  const { nav, cx } = start({ addProjectMenu: true, overlay: "menu-1" });
  let view = nav.addProjectMenuView(asCtx(cx));
  for (const label of ["Add project", "Browse folder…", "Clone from URL…", "Create new project…"])
    assert.ok(strings(view).includes(label));
  const hostButton = nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID);
  clickOf(hostButton)({}, asCtx(cx));
  assert.equal(nav.addHostPage, true);
  view = nav.addProjectMenuView(asCtx(cx));
  assert.ok(strings(view).includes("Project host"));
  const hostRow = nodeWith(
    view,
    "id",
    `${WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID_PREFIX}${encodeURIComponent(JSON.stringify("remote"))}`,
  );
  clickOf(hostRow)({}, asCtx(cx));
  assert.equal(nav.addHost, "remote");
  assert.equal(nav.addHostPage, false);
  view = nav.addProjectMenuView(asCtx(cx));
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID))({}, asCtx(cx));
  view = nav.addProjectMenuView(asCtx(cx));
  assert.deepEqual(
    calls(
      nodeWith(
        view,
        "id",
        `${WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID_PREFIX}${encodeURIComponent(JSON.stringify("remote"))}`,
      ),
      "checked",
    ),
    [[true]],
  );
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID))({}, asCtx(cx));
  view = nav.addProjectMenuView(asCtx(cx));
  const browse = nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID);
  hoverOf(browse)(true, asCtx(cx));
  const clone = nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID);
  hoverOf(clone)(true, asCtx(cx));
  assert.equal(nav.addProjectIndex, 1);
  hoverOf(clone)(true, asCtx(cx));
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID))({}, asCtx(cx));
  assert.deepEqual(closed, ["menu-1"]);
  assert.deepEqual((opened[0] as { props: unknown }).props, {
    addProjectForm: "clone",
    addProjectHost: "remote",
  });
  const failing = new Nav();
  failing.addHost = "missing";
  internals(failing).openAddProjectWindow("browse");
  assert.equal(opened.length, 1);
});

test("add-project menu keyboard wraps, enters hosts and activates rows", () => {
  host.machines = [{ name: "remote" }];
  const { nav, cx } = start({ addProjectMenu: true, overlay: "menu-1" });
  let key = keyOf(nav.addProjectMenuView(asCtx(cx)));
  key({ key: "down" }, asCtx(cx));
  assert.equal(nav.addProjectIndex, 1);
  key({ key: "up" }, asCtx(cx));
  assert.equal(nav.addProjectIndex, 0);
  key({ key: "right" }, asCtx(cx));
  assert.equal(nav.addHostPage, true);
  key({ key: "down" }, asCtx(cx));
  key({ key: "enter" }, asCtx(cx));
  assert.equal(nav.addHostPage, false);
  assert.equal(nav.addHost, "remote");
  key({ key: "up" }, asCtx(cx));
  key({ key: "down" }, asCtx(cx));
  key({ key: "enter" }, asCtx(cx));
  assert.deepEqual(closed, ["menu-1"]);
  const paged = new Nav();
  paged.addHostPage = true;
  paged.addProjectIndex = 99;
  key = keyOf(paged.addProjectMenuView(asCtx(cx)));
  key({ key: "space" }, asCtx(cx));
  paged.addProjectIndex = 99;
  internals(paged).activateAddProjectRow([]);
  paged.addHost = "remote";
  internals(paged).setAddHostPage(true, [{ id: "remote", label: "remote" }]);
  assert.equal(paged.addProjectIndex, 0);
  internals(paged).setAddHostPage(false, []);
  assert.equal(paged.addProjectIndex, 0);
  const single = new Nav();
  key = keyOf(single.addProjectMenuView(asCtx(cx)));
  key({ key: "right" }, asCtx(cx));
  key({ key: "x" }, asCtx(cx));
  key({ key: "escape" }, asCtx(cx));
  assert.deepEqual(closed, ["menu-1"]);
  assert.equal(single.addHostPage, false);
});

test("add-project menu uses platform labels and unique machine names", () => {
  host.machines = [{ name: null }, { name: "remote" }, { name: "remote" }];
  hooks.__herdrWindow = () => ({ platform: "macos" });
  const { nav, cx } = start({ addProjectMenu: true });
  const view = nav.addProjectMenuView(asCtx(cx));
  assert.ok(strings(view).includes("Local Mac"));
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID))({}, asCtx(cx));
  const hosts = internals(nav).addProjectMenuChoices(navTheme) as unknown[];
  assert.equal(hosts.length, 3);
});

test("browse window picks a git repository automatically", async () => {
  host.pick = async () => "/git/repo";
  host.exec = async (command, _args, options) => {
    if (command === "git" && options?.cwd === "/git/repo")
      return { code: 0, stdout: "/git/repo\n", stderr: "" };
    return { code: 1, stdout: "", stderr: "not a git repository" };
  };
  const cx = contextOf();
  start({ addProjectForm: "browse", addProjectHost: null, overlay: "browse-1" }, cx);
  assert.equal(cx.tasks.length, 1);
  await Promise.all(cx.tasks);
  assert.deepEqual(readUserProjects(), [{ folder: "/git/repo", machine: null }]);
  assert.deepEqual(ran, [["space.new", { folder: "/git/repo" }]]);
  assert.deepEqual(closed, ["browse-1"]);
});

test("browse window cancels and reports picker failures", async () => {
  host.pick = async () => null;
  let cx = contextOf();
  start({ addProjectForm: "browse", addProjectHost: null, overlay: "browse-1" }, cx);
  await Promise.all(cx.tasks);
  assert.deepEqual(closed, ["browse-1"]);
  assert.deepEqual(readUserProjects(), []);
  host.pick = async () => {
    throw new Error("picker failed");
  };
  cx = contextOf();
  const { nav } = start(
    { addProjectForm: "browse", addProjectHost: null, overlay: "browse-2" },
    cx,
  );
  await Promise.all(cx.tasks);
  assert.equal(nav.formError, "Error: picker failed");
  assert.equal(nav.formBusy, false);
});

test("browse window opens a review for plain folders and surfaces scan errors", async () => {
  host.pick = async () => "/plain";
  host.exec = async (command) => {
    if (command === "git") return { code: 128, stdout: "", stderr: "not a git repository" };
    if (command === "sh") return { code: 0, stdout: "end\0", stderr: "" };
    return { code: 1, stdout: "", stderr: "unexpected" };
  };
  let cx = contextOf();
  start({ addProjectForm: "browse", addProjectHost: null, overlay: "browse-1" }, cx);
  await Promise.all(cx.tasks);
  assert.deepEqual((opened[0] as { props: { addProjectReview: unknown } }).props.addProjectReview, {
    folder: "/plain",
    host: null,
    repositories: [],
    truncated: false,
  });
  assert.deepEqual(closed, ["browse-1"]);
  host.pick = async () => "/throw";
  host.exec = async () => {
    throw new Error("scan failed");
  };
  cx = contextOf();
  const { nav } = start(
    { addProjectForm: "browse", addProjectHost: null, overlay: "browse-2" },
    cx,
  );
  await Promise.all(cx.tasks);
  assert.equal(nav.formError, "Error: scan failed");
  assert.equal(nav.formBusy, false);
});

test("submitting a browse window without a path keeps the form open", async () => {
  const { nav, cx } = start({ addProjectForm: "browse", addProjectHost: "remote" });
  const internal = internals(nav);
  await internal.submitFolderFromBrowseWindow(asCtx(cx), "browse-1");
  assert.equal(nav.formError, "Enter an absolute folder path on the selected host.");
  assert.deepEqual(closed, []);
});

test("clone and create forms run their commands and open workspaces", async () => {
  const execs: unknown[][] = [];
  host.exec = async (command, args) => {
    execs.push([command, args]);
    return { code: 0, stdout: "", stderr: "" };
  };
  let { nav, cx } = start({ addProjectForm: "clone", addProjectHost: null, overlay: "clone-1" });
  inputOf(nav, "urlInput").set_value("https://github.com/example/repo.git");
  inputOf(nav, "destInput").set_value("/work");
  await nav.submitAddProject(asCtx(cx));
  assert.deepEqual(execs[0], [
    "git",
    ["clone", "--", "https://github.com/example/repo.git", "/work/repo"],
  ]);
  assert.deepEqual(ran[0], ["space.new", { folder: "/work/repo" }]);
  assert.deepEqual(closed, ["clone-1"]);
  ({ nav, cx } = start({ addProjectForm: "create", addProjectHost: null, overlay: "create-1" }));
  inputOf(nav, "nameInput").set_value("new-project");
  inputOf(nav, "destInput").set_value("/work");
  await nav.submitAddProject(asCtx(cx));
  assert.deepEqual(execs.slice(1), [
    ["mkdir", ["--", "/work/new-project"]],
    ["git", ["init", "--", "/work/new-project"]],
  ]);
  assert.deepEqual(closed, ["clone-1", "create-1"]);
});

test("failed and busy submissions stay in the form and notify", async () => {
  host.exec = async () => ({ code: 1, stdout: "", stderr: "repository not found" });
  const { nav, cx } = start({ addProjectForm: "clone", addProjectHost: null, overlay: "clone-1" });
  inputOf(nav, "urlInput").set_value("https://github.com/example/missing.git");
  inputOf(nav, "destInput").set_value("/work");
  const before = cx.count;
  await nav.submitAddProject(asCtx(cx));
  assert.equal(nav.formError, "repository not found");
  assert.equal(cx.count > before, true);
  assert.deepEqual(closed, []);
  nav.formBusy = true;
  await nav.submitAddProject(asCtx(cx));
  const invalid = new Nav();
  hooks.__herdrProps = () => ({ addProjectForm: "other" });
  await invalid.submitAddProject(asCtx(cx));
});

test("folder picking sets the destination and clears busy on every outcome", async () => {
  const { nav, cx } = start({ addProjectForm: "clone", addProjectHost: null });
  host.pick = async () => "/picked";
  await nav.pickFolderForForm(asCtx(cx));
  assert.equal(nav.destInput?.value(), "/picked");
  host.pick = async () => {
    throw new Error("pick failed");
  };
  await nav.pickFolderForForm(asCtx(cx));
  assert.equal(nav.formError, "Error: pick failed");
  assert.equal(nav.formBusy, false);
  nav.formBusy = true;
  const current = nav.destInput?.value();
  await nav.pickFolderForForm(asCtx(cx));
  assert.equal(nav.destInput?.value(), current);
});

test("form views expose headings, fields, footers and escape handling", () => {
  const { nav, cx } = start({
    addProjectForm: "clone",
    addProjectHost: "remote",
    overlay: "clone-1",
  });
  nav.formError = "clone failed";
  let view = nav.addProjectFormView(asCtx(cx));
  assert.ok(strings(view).includes("Clone from URL"));
  assert.ok(strings(view).includes("clone failed"));
  assert.equal(calls(view, "accessibility_label").flat().includes("Choose folder"), false);
  keyOf(view)({ key: "escape" }, asCtx(cx));
  assert.deepEqual(closed, ["clone-1"]);
  nav.formBusy = true;
  view = nav.addProjectFormView(asCtx(cx));
  assert.ok(strings(view).includes("Working…"));
  keyOf(view)({ key: "escape" }, asCtx(cx));
  assert.deepEqual(closed, ["clone-1"]);
  for (const id of [WORKSPACE_SETTINGS__CLONE_CANCEL_ID, WORKSPACE_SETTINGS__CLONE_SUBMIT_ID]) {
    assert.deepEqual(calls(nodeWith(view, "id", id), "disabled"), [[true]]);
  }
  nav.formBusy = false;
  nav.addHost = null;
  hooks.__herdrProps = () => ({
    addProjectForm: "create",
    addProjectHost: null,
    overlay: "create-1",
  });
  view = nav.addProjectFormView(asCtx(cx));
  assert.ok(strings(view).includes("Create new project"));
  assert.ok(strings(view).includes("Choose folder"));
  const browse = nodeWith(view, "id", WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID);
  assert.deepEqual(calls(browse, "role"), [["button"]]);
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__CREATE_CANCEL_ID))({}, asCtx(cx));
  assert.deepEqual(closed, ["clone-1", "create-1"]);
});

test("browse form shows its host, path, error and footer actions", async () => {
  const { nav, cx } = start({
    addProjectForm: "browse",
    addProjectHost: "remote",
    overlay: "browse-1",
  });
  nav.formError = "browse failed";
  let view = nav.browseProjectForm(navTheme);
  assert.ok(strings(view).includes("Browse folder on remote"));
  assert.ok(strings(view).includes("browse failed"));
  assert.ok(strings(view).includes("Open folder"));
  nodeWith(view, "id", WORKSPACE_SETTINGS__BROWSE_FORM_ID);
  nodeWith(view, "id", WORKSPACE_SETTINGS__BROWSE_PATH_INPUT_ID);
  keyOf(view)({ key: "escape" }, asCtx(cx));
  assert.deepEqual(closed, ["browse-1"]);
  nav.formBusy = true;
  keyOf(nav.browseProjectForm(navTheme))({ key: "escape" }, asCtx(cx));
  assert.deepEqual(closed, ["browse-1"]);
  nav.formBusy = false;
  nav.addHost = null;
  hooks.__herdrProps = () => ({
    addProjectForm: "browse",
    addProjectHost: null,
    overlay: "browse-2",
  });
  view = nav.browseProjectForm(navTheme);
  assert.ok(strings(view).includes("Browse folder"));
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__BROWSE_CANCEL_ID))({}, asCtx(cx));
  assert.deepEqual(closed, ["browse-1", "browse-2"]);
  await nav.submitAddProject(asCtx(cx));
  assert.equal(nav.formError, "Enter an absolute folder path on the selected host.");
});

test("review view toggles repositories, imports folders and opens folders", () => {
  const review = reviewOf();
  const cx = contextOf();
  const { nav } = start({ addProjectReview: review, overlay: "review-1" }, cx);
  assert.equal(nav.selectedProjectPaths.size, 2);
  let view = nav.addProjectReviewView(review);
  assert.ok(strings(view).includes("Found 2 repositories in /git"));
  const first = nodeWith(
    view,
    "id",
    `${WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX}${encodeURIComponent(JSON.stringify("/git/orca"))}`,
  );
  clickOf(first)({}, asCtx(cx));
  assert.equal(nav.selectedProjectPaths.has("/git/orca"), false);
  clickOf(first)({}, asCtx(cx));
  assert.equal(nav.selectedProjectPaths.has("/git/orca"), true);
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_CANCEL_ID))({}, asCtx(cx));
  assert.deepEqual(closed, ["review-1"]);
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID))(
    {},
    asCtx(cx),
  );
  assert.deepEqual(readUserProjects(), [{ folder: "/git", machine: null }]);
  assert.deepEqual(ran, [["space.new", { folder: "/git" }]]);
});

test("review view imports selected repositories separately and flags truncation", () => {
  const review = reviewOf({ host: "remote", truncated: true });
  const cx = contextOf();
  const { nav } = start({ addProjectReview: review, overlay: "review-2" }, cx);
  const view = nav.addProjectReviewView(review);
  assert.ok(
    strings(view).includes("The scan reached its safety limit. The list may be incomplete."),
  );
  clickOf(nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID))({}, asCtx(cx));
  assert.deepEqual(readUserProjects(), [
    { folder: "/git/orca", machine: "remote" },
    { folder: "/git/tooling", machine: "remote" },
  ]);
  assert.deepEqual(ran, [
    ["space.new", { folder: "/git/orca", machine: "remote" }],
    ["space.new", { folder: "/git/tooling", machine: "remote" }],
  ]);
  assert.deepEqual(closed, ["review-2"]);
  const empty = nav.addProjectReviewView(reviewOf({ repositories: [] }));
  assert.ok(
    strings(empty).includes("No Git repositories found. Open this folder as a folder project?"),
  );
});

test("every menu row kind renders identity, values and check marks", () => {
  setOptions({ sortBy: "name", groupBy: "repo" });
  const { nav, cx } = start({ navMenu: "workspace-options", overlay: "opt-1" });
  const rows: Row[] = [
    { kind: "label", text: "Label" },
    { kind: "heading", text: "Heading" },
    { kind: "separator" },
    { kind: "groupby" },
    {
      kind: "filter",
      key: "hideDefaultBranchWorkspace",
      label: "Hide default branch",
      icon: "icon.svg",
    },
    { kind: "filter", label: "Disabled", icon: "icon.svg", disabled: true, note: "not available" },
    { kind: "page", page: "sort", label: "Sort", value: "Name" },
    { kind: "action", command: "refresh", label: "Refresh", value: "Run" },
    { kind: "gap", label: "Gap", note: "gap note" },
    { kind: "radio", key: "sortBy", value: "name", label: "Name", checked: true },
    { kind: "host", host: null, label: "This computer", checked: true },
    { kind: "project", project: "/a", label: "Alpha", checked: true },
    { kind: "projectClear", label: "Clear", disabled: true },
    { kind: "toggle", key: "hideSleepingWorkspaces", label: "Toggle", checked: true },
    { kind: "back", label: "Back" },
  ];
  rows.forEach((row, index) => nav.menuRow(row, index, navTheme));
  assert.ok(
    strings(
      nav.menuRow({ kind: "page", page: "sort", label: "Sort", value: "Name" }, 0, navTheme),
    ).includes("Name ›"),
  );
  assert.ok(
    strings(
      nav.menuRow(
        { kind: "action", command: "refresh", label: "Refresh", value: "Run" },
        0,
        navTheme,
      ),
    ).includes("Run"),
  );
  assert.ok(
    strings(nav.menuRow({ kind: "gap", label: "Gap" }, 0, navTheme)).includes("Unavailable"),
  );
  const option = nav.menuRow(rows[6], 0, navTheme);
  hoverOf(option)(true, asCtx(cx));
  nav.at = 0;
  assert.ok(
    calls(nav.menuRow(rows[6], 0, navTheme), "bg").some((args) => args[0] === navTheme.selected),
  );
  clickOf(nav.menuRow(rows[7], 0, navTheme))({}, asCtx(cx));
  assert.ok(String(ran.at(-1)?.[0]).endsWith(".refresh"));
  assert.deepEqual(closed, ["opt-1"]);
  assert.equal(ownHandler(nav.menuRow(rows[12], 0, navTheme), "on_click"), undefined);
});

test("act ignores disabled rows and advances back and page rows", () => {
  const { nav, cx } = start({ navMenu: "workspace-options", overlay: "opt-1" });
  const before = cx.count;
  nav.act({ kind: "project", project: "/a", disabled: true }, asCtx(cx));
  assert.equal(cx.count, before);
  nav.act({ kind: "page", page: "sort" }, asCtx(cx));
  assert.equal(nav.page, "sort");
  nav.act({ kind: "back" }, asCtx(cx));
  assert.equal(nav.page, null);
  nav.act({ kind: "action", command: "refresh" }, asCtx(cx));
  assert.ok(String(ran.at(-1)?.[0]).endsWith(".refresh"));
  assert.deepEqual(closed, ["opt-1"]);
  nav.act({ kind: "toggle", key: "hideSleepingWorkspaces" }, asCtx(cx));
  assert.equal(savedOptions().hideSleepingWorkspaces, true);
  nav.close();
});

test("close releases every input state", () => {
  const { nav } = start({ addProjectForm: "clone", addProjectHost: null });
  assert.ok(nav.urlInput);
  nav.close();
  nav.destInput?.set_value("/after-close");
  assert.equal(nav.destInput?.value(), "/after-close");
});
