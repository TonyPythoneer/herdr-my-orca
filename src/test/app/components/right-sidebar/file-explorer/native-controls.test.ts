import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { Context, Element } from "@/test/stubs/gpui-kit";
import Files from "@/app/components/right-sidebar/file-explorer/Files.herdr";
import {
  FILES__LIST_ENTRIES_PER_FOLDER_COUNT,
  FILES__LIST_ENTRIES_TOTAL_COUNT,
} from "@/settings/system-settings/files-policy";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { recordedElement } from "@/test/stubs/gpui-recording";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";

type RecordedNode = { n: string; a: unknown[]; c: [string, unknown[]][] };
type ToolbarButton = Parameters<Files["toolbarButton"]>[0];

vi.mock("@/test/stubs/gpui-kit.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/test/stubs/gpui-kit")>()),
  div: () => recordedElement("div"),
}));
const virtualList = vi.hoisted(() => ({
  current: null as null | {
    count: number;
    key: (index: number) => string;
    rows: (range: { start: number; end: number }) => unknown[];
  },
}));

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/test/stubs/gpui-base")>()),
  Button: {
    new: (id?: string) => {
      const button = recordedElement("Button");
      return typeof id === "string" ? button.id(id) : button;
    },
  },
  Input: { new: () => recordedElement("Input") },
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
  v_virtual_list: (
    id: string,
    count: number,
    _size: number,
    key: (index: number) => string,
    rows: (range: { start: number; end: number }) => unknown[],
  ) => {
    virtualList.current = { count, key, rows };
    return recordedElement("v_virtual_list").id(id);
  },
}));

afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

function record(element: Element): RecordedNode {
  return Reflect.get(element, "__node") as RecordedNode;
}

function button(
  view: Files,
  id: string,
  action: (event: unknown, cx: Context) => void,
): RecordedNode {
  const options: ToolbarButton = {
    id,
    label: id,
    icon: recordedElement("icon") as ToolbarButton["icon"],
    action,
    enabled: true,
    theme: { muted: "#1", hover: "#2", foreground: "#3" },
  };
  return record(view.toolbarButton(options) as Element);
}

test("toolbar controls keep unique IDs and run only their own actions", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const actions: string[] = [];
  const view = new Files();
  const refresh = button(view, "files--refresh-button", () => actions.push("refresh"));
  const collapse = button(view, "files--collapse-all-button", () => actions.push("collapse"));
  const tree = {
    c: [
      ["child", [refresh]],
      ["child", [collapse]],
    ],
  };

  assert.deepEqual(duplicateRecordedIds(tree), []);
  const activate = (id: string) => {
    const handler = runtime.handlers.find(
      ([name, , owner]) => name === "on_click" && owner === id,
    )?.[1];
    assert.ok(handler, `click handler for ${id}`);
    handler({}, {} as Context);
  };
  activate("files--refresh-button");
  assert.deepEqual(actions, ["refresh"]);
  activate("files--collapse-all-button");
  assert.deepEqual(actions, ["refresh", "collapse"]);
});

test("a context menu row tracks the pointer and opens its submenu, while a plain row closes it", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const calls: string[] = [];
  const view = new Files();
  Object.assign(view, {
    openIn: () => calls.push("open"),
    closeOpenIn: () => calls.push("close"),
  });
  const item = (identity: string, track?: (event: never) => void) =>
    view.menuItem({
      identity,
      label: identity,
      icon: "folder",
      name: identity,
      track,
    } as never);
  item("tracked", () => calls.push("track"));
  item("plain");
  const move = (index: number) => {
    const moves = runtime.handlers.filter(([name]) => name === "on_mouse_move");
    moves[index][1]({} as never, {} as never);
  };
  move(0);
  assert.deepEqual(calls, ["track", "open"]);
  calls.length = 0;
  move(1);
  assert.deepEqual(calls, ["close"]);
});

test("the file prompt closes on Escape and stops the key event", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const view = new Files();
  Object.assign(view, {
    inputHandle: {},
    prompt: {
      cwd: "/workspace",
      on: null,
      space: "space",
      mode: "rename",
      title: "Rename",
      full: "/workspace/file.txt",
      value: "file.txt",
    },
  });
  view.promptView(new Proxy({}, { get: () => "#c" }) as never);

  const handler = runtime.handlers.find(([name]) => name === "on_key_down")?.[1];
  assert.ok(handler);
  const calls: string[] = [];
  handler({ key: "escape" }, {
    notify: () => calls.push("notify"),
    stop_propagation: () => calls.push("stop"),
  } as never);

  assert.equal(view.prompt, null);
  assert.deepEqual(calls, ["notify", "stop"]);
});

test("the file prompt applies the input value on Enter and stops the key event", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const calls: unknown[][] = [];
  const view = new Files();
  Object.assign(view, {
    input: { value: () => "renamed.txt" },
    apply: (...args: unknown[]) => calls.push(args),
  });
  view.promptInput(new Proxy({}, { get: () => "#c" }) as never);

  const handler = runtime.handlers.find(([name]) => name === "on_key_down")?.[1];
  assert.ok(handler);
  const cx = { stop_propagation: () => calls.push(["stop"]) };
  handler({ key: "enter" }, cx as never);

  assert.deepEqual(calls, [["renamed.txt", cx], ["stop"]]);
});

const WORKSPACE_KEY = '{"cwd":"/repo","on":null,"space":"s1"}';
const WORKSPACE_LOCATION = { cwd: "/repo", on: null, space: "s1" };
const theme = new Proxy({}, { get: () => "#112233" }) as never;
const noopCx = { notify() {}, spawn() {} } as never;

function explorerAt(listing: { name: string; dir: boolean }[]): Files {
  const view = Object.assign(new Files(), {
    context: { key: WORKSPACE_KEY, cwd: "/repo", on: null },
    root: "/repo",
    on: null,
    git: false,
    ignored: new Set<string>(),
    entries: new Map(),
    folders: new Set<string>(),
    nfMap: null,
    nfCollapsed: new Set<string>(),
    pending: new Set<string>(),
    statusCodes: {},
    folderStatusCodes: {},
    folderErrors: {},
    selected: null,
    file: null,
    name: { value: () => "" },
    treeFocus: { focus: () => undefined, is_focused: () => true },
  });
  view.updateFolderEntries("", listing);
  return view;
}

function renderTree(view: Files): { keys: string[]; rows: RecordedNode[] } {
  view.treeList(theme);
  const list = virtualList.current;
  assert.ok(list, "tree list rendered");
  const keys = Array.from({ length: list.count }, (_, index) => list.key(index));
  const rows = list.rows({ start: 0, end: list.count }).map((row) => record(row as Element));
  return { keys, rows };
}

test("reloading and collapsing folders reuses the capacity freed from the file tree", () => {
  const view = explorerAt([]);
  const files = Array.from({ length: FILES__LIST_ENTRIES_PER_FOLDER_COUNT }, (_, index) => ({
    name: `${index}.txt`,
    dir: false,
  }));
  for (let offset = 0; offset < FILES__LIST_ENTRIES_TOTAL_COUNT; offset += files.length) {
    const folder = `open-${offset}`;
    view.folders.add(folder);
    view.updateFolderEntries(folder, files);
  }
  view.updateFolderEntries("other", files);
  assert.deepEqual(view.entries.get("other"), []);

  view.updateFolderEntries("open-0", []);
  view.updateFolderEntries("other", files);
  assert.equal(view.entries.get("other")?.length, files.length);

  view.toggle(`open-${files.length}`, noopCx);
  view.updateFolderEntries("open-0", files);
  assert.equal(view.entries.get("open-0")?.length, files.length);
});

function treeHandler(name: string): (...args: unknown[]) => unknown {
  const handler = agentConfigRuntime()
    ?.handlers.filter(
      ([handlerName, , owner]) => handlerName === name && owner === "files--tree-list",
    )
    .at(-1)?.[1];
  assert.ok(handler, `${name} handler on the tree list`);
  return handler;
}

function valueOf(node: RecordedNode, name: string): unknown {
  return node.c.find(([call]) => call === name)?.[1][0];
}

test("file rows keep path identities and selection when a new file reorders the open list", () => {
  setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const view = explorerAt([
    { name: "src", dir: true },
    { name: "a.ts", dir: false },
    { name: "c.ts", dir: false },
  ]);
  const before = renderTree(view);
  assert.deepEqual(before.keys, ["src", "a.ts", "c.ts"]);
  treeHandler("on_item_click")("c.ts", noopCx);
  assert.equal(view.selected, "c.ts");

  view.updateFolderEntries("", [
    { name: "src", dir: true },
    { name: "a.ts", dir: false },
    { name: "b.ts", dir: false },
    { name: "c.ts", dir: false },
  ]);
  const after = renderTree(view);
  assert.deepEqual(after.keys, ["src", "a.ts", "b.ts", "c.ts"]);
  assert.equal(after.keys.indexOf("c.ts"), 3);
  assert.deepEqual(
    after.rows.map((row) => valueOf(row, "id")),
    ["files--tree-row-src", "files--tree-row-a.ts", "files--tree-row-b.ts", "files--tree-row-c.ts"],
  );
  assert.equal(view.selected, "c.ts");
  treeHandler("on_item_click")("a.ts", noopCx);
  assert.equal(view.selected, "a.ts");
});

test("a context menu opened after a reorder targets the same path and keeps its action order", () => {
  setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const opened: unknown[] = [];
  vi.stubGlobal("__herdrOpenOverlay", (spec: unknown) => {
    opened.push(spec);
    return "menu-overlay";
  });
  const view = explorerAt([
    { name: "src", dir: true },
    { name: "a.ts", dir: false },
    { name: "b.ts", dir: false },
    { name: "c.ts", dir: false },
  ]);
  renderTree(view);
  treeHandler("on_item_secondary_click")("c.ts", {}, { stop_propagation() {} });

  assert.deepEqual((opened[0] as { props: unknown }).props, {
    tab: "file",
    target: { path: "c.ts", dir: false, location: WORKSPACE_LOCATION },
  });
  const menu = record(view.menuView(theme) as Element);
  const itemIds = menu.c.flatMap(([call, args]) => {
    const elements =
      call === "child"
        ? [args[0] as RecordedNode]
        : call === "children"
          ? (args[0] as RecordedNode[])
          : [];
    return elements.flatMap((el) => {
      const id = valueOf(el, "id");
      return id === undefined ? [] : [id];
    });
  });
  assert.deepEqual(itemIds, [
    "files--context-menu-item-new-file",
    "files--context-menu-item-new-folder",
    "files--context-menu-item-copy-file",
    "files--context-menu-item-copy-path",
    "files--context-menu-item-copy-relative-path",
    "files--context-menu-item-duplicate-file",
    "files--context-menu-item-view-file",
    "files--context-menu-item-open-in",
    "files--context-menu-item-reveal",
    "files--context-menu-item-rename",
    "files--context-menu-item-delete",
  ]);
});

test("a nested context action copies the path of the row its menu opened for after a reorder", () => {
  const opened: { props: { target: unknown } }[] = [];
  const closed: unknown[] = [];
  const copied: string[] = [];
  vi.stubGlobal("__herdrSpaces", () => [
    { id: "s1", active: true, machine: null, folder: "/repo" },
  ]);
  vi.stubGlobal("__herdrOpenOverlay", (spec: { props: { target: unknown } }) => {
    opened.push(spec);
    return "menu-overlay";
  });
  vi.stubGlobal("__herdrProps", () => ({
    overlay: "menu-overlay",
    target: opened[0].props.target,
  }));
  vi.stubGlobal("__herdrCloseOverlay", (id: unknown) => closed.push(id));
  vi.stubGlobal("__clipboard_write_text", (text: string) => copied.push(text));
  const view = explorerAt([
    { name: "src", dir: true },
    { name: "a.ts", dir: false },
    { name: "c.ts", dir: false },
  ]);
  view.menu("c.ts", { name: "c.ts", dir: false });
  view.updateFolderEntries("", [
    { name: "src", dir: true },
    { name: "a.ts", dir: false },
    { name: "b.ts", dir: false },
    { name: "c.ts", dir: false },
  ]);

  view.act("copy-rel", noopCx);
  view.act("copy-path", noopCx);

  assert.deepEqual(copied, ["c.ts", "/repo/c.ts"]);
  assert.deepEqual(closed, ["menu-overlay", "menu-overlay"]);
});
