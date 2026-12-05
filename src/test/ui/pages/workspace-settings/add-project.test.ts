import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { callsOf } from "../../../stubs/gpui-kit.ts";
import Nav from "../../../../ui/pages/workspace-settings/native-workspace-settings.ts";
import Sidebar from "../../../../ui/regions/left-sidebar/native-sidebar-projects.ts";
import { readUserProjects } from "../../../../stores/workspace/project-catalog.js";
import { PROJECTS__CATALOG_SHARED_KEY } from "../../../../config/system-settings/projects-policy.js";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ID,
  WORKSPACE_SETTINGS__CLONE_CANCEL_ID,
  WORKSPACE_SETTINGS__CLONE_DEST_BROWSE_ID,
  WORKSPACE_SETTINGS__CLONE_SUBMIT_ID,
  WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX,
  WORKSPACE_SETTINGS__CREATE_FORM_ID,
  WORKSPACE_SETTINGS__CREATE_SUBMIT_ID,
} from "../../../../config/definitions/ui-ids/workspace-settings-ids.js";

type Ctx = Parameters<Nav["render"]>[0];

type Hooks = {
  __herdrProps?: () => unknown;
  __herdrShared?: (key: string) => unknown;
  __herdrSetShared?: (key: string, value: unknown) => void;
  __herdrLayout?: () => unknown;
  __herdrRun?: (...args: unknown[]) => void;
  __herdrCloseOverlay?: (id?: string) => void;
  __herdrOpenOverlay?: (spec: unknown) => string;
  __herdrExec?: (
    command: string,
    args: string[],
    options?: { cwd?: string; on?: string | null; timeout?: number },
  ) => { code: number; stdout?: string; stderr?: string };
};

const host = vi.hoisted(() => ({
  pick: null as null | (() => Promise<string | null>),
  machines: [] as { name: string }[],
}));

vi.mock("../../../stubs/herdr.ts", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    exec: (
      command: string,
      args: string[] = [],
      options?: { cwd?: string; on?: string | null; timeout?: number },
    ) =>
      Promise.resolve(
        (globalThis as unknown as Hooks).__herdrExec?.(command, args, options) ?? {
          code: 0,
          stdout: "",
          stderr: "",
        },
      ),
    machines: () => host.machines,
    pickFolder: () => host.pick?.() ?? Promise.resolve(null),
  };
});

vi.mock("../../../stubs/gpui-base.ts", async () => {
  const kit = await import("../../../stubs/gpui-kit.ts");
  class FakeInput {
    private text: string;
    constructor(value = "") {
      this.text = value;
    }
    value() {
      return this.text;
    }
    set_value(value: string) {
      this.text = value;
    }
    focus() {}
    on() {}
  }
  return {
    v_flex: () => kit.div(),
    h_flex: () => kit.div(),
    Button: { new: (id: string) => kit.div().id(id) },
    Input: { new: () => kit.div() },
    InputState: { new: (options: { value?: string } = {}) => new FakeInput(options.value) },
  };
});

const hooks = globalThis as unknown as Hooks;
let opened: unknown[];
let closed: unknown[];
let ran: unknown[][];
const localStorageValues = new Map<string, string>();

function contextOf() {
  const cx = {
    count: 0,
    tasks: [] as Promise<void>[],
    spawn(task: (taskCx: Ctx) => Promise<void>) {
      cx.tasks.push(task(cx as unknown as Ctx));
    },
    stop_propagation() {},
    focused: 0,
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
  };
  return cx as unknown as Ctx & { count: number; tasks: Promise<void>[] };
}

function nodesOf(root: object): object[] {
  const nodes = [root];
  for (let i = 0; i < nodes.length; i++) {
    for (const [, args] of callsOf(nodes[i] as object)) {
      for (const arg of args.flat()) {
        if (typeof arg === "object" && arg !== null && !nodes.includes(arg)) nodes.push(arg);
      }
    }
  }
  return nodes;
}

function calls(root: object, name: string): unknown[][] {
  return nodesOf(root)
    .flatMap((node) => callsOf(node))
    .filter(([method]) => method === name)
    .map(([, args]) => args);
}

function nodeWith(root: object, method: string, value: unknown): object {
  const found = nodesOf(root).find((node) =>
    callsOf(node).some(([name, args]) => name === method && args[0] === value),
  );
  assert.ok(found);
  return found;
}

function strings(root: object): string[] {
  return nodesOf(root).flatMap((node) =>
    callsOf(node).flatMap(([, args]) =>
      args.filter((arg): arg is string => typeof arg === "string"),
    ),
  );
}

async function chooseLocalProjectFolder(cx = contextOf()): Promise<void> {
  hooks.__herdrProps = () => ({ addProjectMenu: true, overlay: "menu-1" });
  const menuCx = contextOf();
  const browse = nodeWith(
    new Nav().addProjectMenuView(menuCx),
    "id",
    WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID,
  );
  (calls(browse, "on_click")[0]?.[0] as () => void)();
  assert.deepEqual(menuCx.tasks, []);
  const window = opened.shift() as { kind: string; props: object } | undefined;
  assert.equal(window?.kind, "window");
  hooks.__herdrProps = () => ({ ...window?.props, overlay: "browse-1" });
  new Nav().init({}, cx);
  assert.equal(cx.tasks.length, 1);
  await cx.tasks[0];
}

beforeEach(() => {
  opened = [];
  closed = [];
  ran = [];
  host.pick = null;
  host.machines = [];
  localStorageValues.clear();
  globalThis.localStorage = {
    length: 0,
    clear() {
      localStorageValues.clear();
    },
    key: () => null,
    getItem: (key) => localStorageValues.get(key) ?? null,
    removeItem() {},
    setItem: (key, value) => void localStorageValues.set(key, value),
  } as Storage;
  hooks.__herdrProps = () => ({});
  const sharedValues = new Map<string, unknown>([[PROJECTS__CATALOG_SHARED_KEY, []]]);
  hooks.__herdrShared = (key) => sharedValues.get(key);
  hooks.__herdrSetShared = (key, value) => void sharedValues.set(key, value);
  hooks.__herdrLayout = () => ({ children: [{ id: "left-sidebar", size: { px: 120 } }] });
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
  hooks.__herdrExec = () => ({ code: 0, stdout: "", stderr: "" });
});

test("the add-project menu lists Orca's three actions", () => {
  hooks.__herdrProps = () => ({ addProjectMenu: true, overlay: "menu-1" });
  const nav = new Nav();
  const view = nav.addProjectMenuView(contextOf());
  const labels = strings(view);
  for (const label of ["Add project", "Browse folder…", "Clone from URL…", "Create new project…"])
    assert.ok(labels.includes(label), label);
  nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ID);
  nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID);
  nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID);
  nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_ID);
});

test("the single available project host is exposed as disabled", () => {
  hooks.__herdrProps = () => ({ addProjectMenu: true, overlay: "menu-1" });
  const view = new Nav().addProjectMenuView(contextOf());
  const hostButton = nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID);
  assert.deepEqual(calls(hostButton, "disabled"), [[true]]);
  assert.deepEqual(calls(hostButton, "on_click"), []);
});

test("Browse closes the menu, then picks and registers a Git project before closing the form window", async () => {
  const events: unknown[][] = [];
  hooks.__herdrCloseOverlay = (id) => events.push(["close", id]);
  host.pick = async () => {
    events.push(["pick folder"]);
    return "/git/doggo-rag/src";
  };
  hooks.__herdrExec = (command, args, options) => {
    events.push([command, args, options?.cwd]);
    return { code: 0, stdout: "/git/doggo-rag\n" };
  };
  const sharedValues = new Map<string, unknown>([[PROJECTS__CATALOG_SHARED_KEY, []]]);
  hooks.__herdrShared = (key) => sharedValues.get(key);
  hooks.__herdrSetShared = (key, value) => {
    sharedValues.set(key, value);
    events.push(["save", key, value]);
  };
  hooks.__herdrRun = (...args) => events.push(["run", ...args]);
  await chooseLocalProjectFolder();
  assert.deepEqual(events, [
    ["close", "menu-1"],
    ["pick folder"],
    ["git", ["rev-parse", "--show-toplevel"], "/git/doggo-rag/src"],
    ["save", PROJECTS__CATALOG_SHARED_KEY, [{ folder: "/git/doggo-rag", machine: null }]],
    ["run", "space.new", { folder: "/git/doggo-rag" }],
    ["close", "browse-1"],
  ]);

  localStorageValues.clear();
  const reopened = JSON.parse(JSON.stringify(Object.fromEntries(sharedValues)));
  hooks.__herdrShared = (key) => reopened[key];
  assert.deepEqual(readUserProjects(), [{ folder: "/git/doggo-rag", machine: null }]);
  const sidebar = new Sidebar();
  sidebar.missingFolders = new Set();
  const theme = {} as Parameters<Sidebar["savedProjectRows"]>[1];
  assert.deepEqual(
    sidebar.savedProjectRows([], theme).flatMap((row) => calls(row, "accessibility_label")),
    [["Open saved project doggo-rag"], ["Remove saved project doggo-rag"]],
  );
});

test("the saved list keeps an idle local or remote project beside an open worktree", () => {
  hooks.__herdrShared = (key) =>
    key === PROJECTS__CATALOG_SHARED_KEY
      ? [
          { folder: "/git", machine: null },
          { folder: "/git/orca", machine: null },
          { folder: "/git/orca", machine: "remote" },
        ]
      : undefined;
  const sidebar = new Sidebar();
  sidebar.missingFolders = new Set();
  const git = { repo: '[null,"/git/orca/.git"]' };
  sidebar.git = { '[null,"/git/orca"]': git };
  const theme = {} as Parameters<Sidebar["savedProjectRows"]>[1];
  const rows = [{ w: { id: "worktree", folder: "/other/worktree" }, g: git }];
  assert.deepEqual(
    sidebar.savedProjectRows(rows, theme).map((row) => calls(row, "accessibility_label")[0]),
    [["Open saved project git"], ["Open saved project orca (remote)"]],
  );
});

test("Browse scans a Git base folder and imports only selected repositories", async () => {
  host.pick = () => Promise.resolve("/git");
  const directories = new Map([
    [
      "/git",
      [
        { name: "orca", dir: true },
        { name: "tooling", dir: true },
      ],
    ],
    ["/git/tooling", [{ name: "nested", dir: true }]],
    ["/git/tooling/nested", []],
  ]);
  const gitRoots = new Map([
    ["/git/orca", "/git/orca"],
    ["/git/tooling/nested", "/git/tooling/nested"],
  ]);
  hooks.__herdrExec = (command, args, options) => {
    if (command === "git") {
      const root = gitRoots.get(options?.cwd ?? "");
      return root
        ? { code: 0, stdout: `${root}\n`, stderr: "" }
        : { code: 128, stdout: "", stderr: "not a git repository" };
    }
    if (command === "sh") {
      const entries = directories.get(args[3] ?? "") ?? [];
      return {
        code: 0,
        stdout: `${entries.map((entry) => `d\0${entry.name}\0`).join("")}end\0`,
        stderr: "",
      };
    }
    return { code: 1, stdout: "", stderr: "unexpected command" };
  };
  const cx = contextOf();
  await chooseLocalProjectFolder(cx);
  assert.deepEqual(closed, ["menu-1", "browse-1"]);
  const review = (
    opened[0] as {
      props: {
        addProjectReview: {
          folder: string;
          host: string | null;
          repositories: { path: string; name: string; depth: number }[];
          truncated: boolean;
        };
      };
    }
  ).props.addProjectReview;
  assert.equal(review.folder, "/git");
  assert.deepEqual(
    review.repositories.map(({ path, depth }) => ({ path, depth })),
    [
      { path: "/git/orca", depth: 1 },
      { path: "/git/tooling/nested", depth: 2 },
    ],
  );
  assert.deepEqual(ran, []);

  hooks.__herdrProps = () => ({ addProjectReview: review, overlay: "review-1" });
  const reviewNav = new Nav();
  reviewNav.init({}, cx);
  const nestedRepo = nodeWith(
    reviewNav.renderBody(cx),
    "id",
    `${WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX}${encodeURIComponent(JSON.stringify("/git/tooling/nested"))}`,
  );
  (calls(nestedRepo, "on_click")[0]?.[0] as (event: unknown, cx: Ctx) => void)({}, cx);
  const importButton = nodeWith(
    reviewNav.renderBody(cx),
    "id",
    WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID,
  );
  (calls(importButton, "on_click")[0]?.[0] as () => void)();
  assert.deepEqual(readUserProjects(), [{ folder: "/git/orca", machine: null }]);
  assert.deepEqual(ran, [["space.new", { folder: "/git/orca" }]]);
  assert.deepEqual(closed, ["menu-1", "browse-1", "review-1"]);
});

test("Browse asks before opening a plain folder as a project", async () => {
  host.pick = () => Promise.resolve("/plain");
  hooks.__herdrExec = (command, args) =>
    command === "git"
      ? { code: 128, stdout: "", stderr: "not a git repository" }
      : command === "sh"
        ? { code: 0, stdout: "end\0", stderr: "" }
        : { code: 1, stdout: "", stderr: "unexpected command" };
  const cx = contextOf();
  await chooseLocalProjectFolder(cx);
  const review = (
    opened[0] as {
      props: {
        addProjectReview: {
          folder: string;
          host: string | null;
          repositories: unknown[];
          truncated: boolean;
        };
      };
    }
  ).props.addProjectReview;
  assert.deepEqual(review, {
    folder: "/plain",
    host: null,
    repositories: [],
    truncated: false,
  });

  hooks.__herdrProps = () => ({ addProjectReview: review, overlay: "review-1" });
  const reviewNav = new Nav();
  reviewNav.init({}, cx);
  const openFolder = nodeWith(
    reviewNav.renderBody(cx),
    "id",
    WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID,
  );
  (calls(openFolder, "on_click")[0]?.[0] as () => void)();
  assert.deepEqual(ran, [["space.new", { folder: "/plain" }]]);
  assert.deepEqual(readUserProjects(), [{ folder: "/plain", machine: null }]);
});

test("cancelling the native folder picker closes the form without adding a project", async () => {
  await chooseLocalProjectFolder();
  assert.deepEqual(closed, ["menu-1", "browse-1"]);
  assert.deepEqual(readUserProjects(), []);
  assert.deepEqual(ran, []);
  assert.deepEqual(opened, []);
});

test("Clone and Create open the form windows", () => {
  hooks.__herdrProps = () => ({ addProjectMenu: true, overlay: "menu-1" });
  const nav = new Nav();
  const view = nav.addProjectMenuView(contextOf());
  const click = (id: string) => {
    const node = nodeWith(view, "id", id);
    (calls(node, "on_click")[0]?.[0] as () => void)();
  };
  click(WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID);
  click(WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_ID);
  assert.deepEqual(
    opened.map((spec) => (spec as { props?: { addProjectForm?: string } }).props?.addProjectForm),
    ["clone", "create"],
  );
  assert.deepEqual(closed, ["menu-1", "menu-1"]);
});

test("the clone form runs git clone and opens the new workspace", async () => {
  hooks.__herdrProps = () => ({
    addProjectForm: "clone",
    addProjectHost: null,
    overlay: "form-1",
  });
  const execs: unknown[][] = [];
  hooks.__herdrExec = (command, args) => {
    execs.push([command, args]);
    return { code: 0 };
  };
  const nav = new Nav();
  const cx = contextOf();
  nav.init({}, cx);
  nav.urlInput?.set_value("https://github.com/example/repo.git");
  nav.destInput?.set_value("/work");
  await nav.submitAddProject(cx);
  assert.deepEqual(execs, [
    ["git", ["clone", "--", "https://github.com/example/repo.git", "/work/repo"]],
  ]);
  assert.deepEqual(ran, [["space.new", { folder: "/work/repo" }]]);
  assert.deepEqual(closed, ["form-1"]);
});

test("the create form makes the folder, initializes git and opens it", async () => {
  hooks.__herdrProps = () => ({
    addProjectForm: "create",
    addProjectHost: null,
    overlay: "form-2",
  });
  const execs: unknown[][] = [];
  hooks.__herdrExec = (command, args) => {
    execs.push([command, args]);
    return { code: 0 };
  };
  const nav = new Nav();
  const cx = contextOf();
  nav.init({}, cx);
  nav.nameInput?.set_value("new-project");
  nav.destInput?.set_value("/work");
  await nav.submitAddProject(cx);
  assert.deepEqual(execs, [
    ["mkdir", ["--", "/work/new-project"]],
    ["git", ["init", "--", "/work/new-project"]],
  ]);
  assert.deepEqual(ran, [["space.new", { folder: "/work/new-project" }]]);
  assert.deepEqual(closed, ["form-2"]);
  const form = nav.addProjectFormView(contextOf());
  nodeWith(form, "id", WORKSPACE_SETTINGS__CREATE_FORM_ID);
  nodeWith(form, "id", WORKSPACE_SETTINGS__CREATE_SUBMIT_ID);
  const chooseFolder = nodeWith(form, "id", WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID);
  assert.deepEqual(calls(chooseFolder, "role"), [["button"]]);
  assert.deepEqual(calls(chooseFolder, "accessibility_label"), [["Choose folder"]]);
});

test("folder picker failures stay in the form and clear its busy state", async () => {
  hooks.__herdrProps = () => ({ addProjectForm: "clone", addProjectHost: null, overlay: "form-4" });
  host.pick = async () => {
    throw new Error("folder picker failed");
  };
  const nav = new Nav();
  const cx = contextOf();
  nav.init({}, cx);
  const form = nav.addProjectFormView(cx);
  const chooseFolder = nodeWith(form, "id", WORKSPACE_SETTINGS__CLONE_DEST_BROWSE_ID);
  const click = calls(chooseFolder, "on_click")[0]?.[0] as (
    event: unknown,
    context: Ctx,
  ) => Promise<void>;
  await click({}, cx);
  assert.equal(nav.formError, "Error: folder picker failed");
  assert.equal(nav.formBusy, false);
  assert.equal(cx.count, 2);
});

test("clone form controls expose disabled semantics while work is in progress", () => {
  hooks.__herdrProps = () => ({ addProjectForm: "clone", addProjectHost: null, overlay: "form-5" });
  const nav = new Nav();
  nav.init({}, contextOf());
  nav.formBusy = true;
  const form = nav.addProjectFormView(contextOf());
  for (const id of [
    WORKSPACE_SETTINGS__CLONE_DEST_BROWSE_ID,
    WORKSPACE_SETTINGS__CLONE_CANCEL_ID,
    WORKSPACE_SETTINGS__CLONE_SUBMIT_ID,
  ]) {
    const control = nodeWith(form, "id", id);
    assert.deepEqual(calls(control, "disabled"), [[true]], id);
    assert.deepEqual(calls(control, "on_click"), [], id);
    assert.deepEqual(calls(control, "cursor_pointer"), [], id);
    assert.deepEqual(calls(control, "hover"), [], id);
  }
});

test("import is disabled when no repositories are selected", () => {
  const review = {
    folder: "/git",
    host: null,
    repositories: [{ path: "/git/orca", name: "orca", depth: 1 }],
    truncated: false,
  };
  const nav = new Nav();
  nav.selectedProjectPaths.clear();
  const view = nav.addProjectReviewView(review);
  const button = nodeWith(view, "id", WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID);
  assert.deepEqual(calls(button, "disabled"), [[true]]);
  assert.deepEqual(calls(button, "on_click"), []);
});

test("a failed clone keeps the form open with the Git error", async () => {
  hooks.__herdrProps = () => ({
    addProjectForm: "clone",
    addProjectHost: null,
    overlay: "form-3",
  });
  hooks.__herdrExec = () => ({ code: 1, stderr: "repository not found" });
  const nav = new Nav();
  const cx = contextOf();
  nav.init({}, cx);
  nav.urlInput?.set_value("https://github.com/example/missing.git");
  nav.destInput?.set_value("/work");
  await nav.submitAddProject(cx);
  assert.equal(nav.formError, "repository not found");
  assert.deepEqual(ran, []);
  assert.deepEqual(closed, []);
});

test("keyboard host selection keeps the menu open and Browse targets the selected machine", async () => {
  host.machines = [{ name: "remote" }];
  hooks.__herdrProps = () => ({ addProjectMenu: true, overlay: "menu-1" });
  const nav = new Nav();
  const cx = contextOf();
  const key = calls(nav.addProjectMenuView(cx), "on_key_down")[0]?.[0] as (
    event: { key: string },
    cx: Ctx,
  ) => void;
  for (const name of ["right", "down", "enter"]) key({ key: name }, cx);
  assert.deepEqual(closed, []);
  assert.ok(strings(nav.addProjectMenuView(cx)).includes("remote"));
  key({ key: "enter" }, cx);
  assert.deepEqual(closed, ["menu-1"]);
  assert.deepEqual((opened[0] as { props: unknown }).props, {
    addProjectForm: "browse",
    addProjectHost: "remote",
  });
  hooks.__herdrProps = () => ({
    addProjectForm: "browse",
    addProjectHost: "remote",
    overlay: "browse-1",
  });
  const form = new Nav();
  form.init({}, cx);
  form.destInput?.set_value("/work/repo");
  hooks.__herdrExec = (_command, _args, options) =>
    options?.cwd === "/work/repo"
      ? { code: 0, stdout: "/work/repo\n", stderr: "" }
      : { code: 1, stdout: "", stderr: "not a git repository" };
  await form.submitAddProject(cx);
  assert.deepEqual(ran, [["space.new", { folder: "/work/repo", machine: "remote" }]]);
  assert.deepEqual(readUserProjects(), [{ folder: "/work/repo", machine: "remote" }]);
  assert.deepEqual(closed, ["menu-1", "browse-1"]);
});

test("project filters are added from search results and removed independently", () => {
  const values = new Map([
    [
      "git.cache.v2",
      JSON.stringify({
        first: { repo: "/work/repo-a", name: "First" },
        second: { repo: "/work/repo-b", name: "Second" },
        third: { repo: "/work/repo-c", name: "Third" },
      }),
    ],
  ]);
  globalThis.localStorage.getItem = (key) => values.get(key) ?? null;
  globalThis.localStorage.setItem = (key, value) => {
    values.set(key, value);
  };
  hooks.__herdrProps = () => ({ navMenu: "workspace-options", overlay: "options-1" });
  const nav = new Nav();
  const cx = contextOf();
  nav.init({}, cx);
  const filters = () => JSON.parse(values.get("workspace.options.v1") ?? "{}").filterRepoIds;
  const open = nodeWith(nav.render(cx), "accessibility_label", "Projects");
  (calls(open, "on_click")[0]?.[0] as (event: unknown, cx: Ctx) => void)({}, cx);
  nav.projectQuery?.set_value("repo-b");
  const rows = nav.render(cx);
  assert.ok(strings(rows).includes("Second"));
  assert.ok(!strings(rows).includes("First"));
  const match = nodeWith(rows, "accessibility_label", "Second");
  (calls(match, "on_click")[0]?.[0] as (event: unknown, cx: Ctx) => void)({}, cx);
  assert.deepEqual(filters(), ["/work/repo-b"]);
  assert.ok(strings(nav.render(cx)).includes("Projects · 1"));
  const remove = nodeWith(nav.render(cx), "accessibility_label", "Remove Second filter");
  (calls(remove, "on_click")[0]?.[0] as (event: unknown, cx: Ctx) => void)({}, cx);
  assert.deepEqual(filters(), []);
  assert.deepEqual(closed, []);
});

test("Projects header keeps activity, workspace options and Add project in source order", () => {
  const shared = new Map<string, unknown>();
  hooks.__herdrShared = (key) => shared.get(key);
  hooks.__herdrSetShared = (key, value) => shared.set(key, value);
  const nav = new Nav();
  const cx = contextOf();
  const labels = () => calls(nav.renderBody(cx), "accessibility_label").flat();
  const click = (label: string) => {
    const node = nodeWith(nav.renderBody(cx), "accessibility_label", label);
    (calls(node, "on_click")[0]?.[0] as (event: unknown, cx: Ctx) => void)({}, cx);
  };
  assert.deepEqual(labels().slice(-3), ["View activity", "Workspace options", "Add project"]);
  click("Collapse Projects");
  assert.ok(labels().includes("Expand Projects"));
  click("View activity");
  assert.ok(labels().includes("Turn off activity view"));
  assert.ok(!labels().includes("Workspace options"));
  click("Turn off activity view");
});
