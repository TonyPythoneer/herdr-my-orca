import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "@/test/stubs/gpui-kit";
import type { Entry, Section } from "@/app/models/source-control/change-status";
import type { ChangesHost } from "@/app/components/right-sidebar/changes-host";
import {
  changeListRowKey,
  changeListRowSizes,
  flattenChangeList,
  type ChangeListRow,
} from "@/app/components/right-sidebar/change-list-view";
import ChangesList from "@/app/components/right-sidebar/ChangesList.herdr";
import {
  SOURCE_CONTROL__ROW_HEIGHT_PX,
  SOURCE_CONTROL__SECTION_HEADER_HEIGHT_PX,
} from "@/settings/ui-settings/source-control-layout";

const dom = vi.hoisted(() => {
  class Node {
    declare nodes: unknown[];
    declare proxy: unknown;
    declare nodeId: string | undefined;
    constructor() {
      this.nodes = [];
    }
    child(value: unknown) {
      this.nodes.push(value);
      return this.proxy;
    }
    children(values: unknown[]) {
      this.nodes.push(...values);
      return this.proxy;
    }
    when(condition: unknown, fn: (el: unknown) => unknown) {
      return condition ? fn(this.proxy) : this.proxy;
    }
    id(value: string) {
      this.nodeId = value;
      return this.proxy;
    }
    static make(): unknown {
      const node = new Node();
      node.proxy = new Proxy(node, {
        get(target, key) {
          return key in target ? Reflect.get(target, key) : () => node.proxy;
        },
      });
      return node.proxy;
    }
  }
  return { make: () => Node.make() };
});

type CapturedList = {
  id: string;
  count: number;
  sizes: number[];
  key: (index: number) => string;
  rows: (range: { start: number; end: number }) => unknown[];
};

const captured = vi.hoisted(() => ({ current: null as CapturedList | null }));

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: () => dom.make(),
  svg: () => dom.make(),
}));
vi.mock("@/test/stubs/gpui-base.ts", () => ({
  Button: { new: () => dom.make() },
  h_flex: () => dom.make(),
  v_flex: () => dom.make(),
  Scrollbar: { vertical: () => dom.make() },
  v_virtual_list: (
    id: string,
    count: number,
    sizes: number[],
    key: (index: number) => string,
    rows: (range: { start: number; end: number }) => unknown[],
  ) => {
    captured.current = { id, count, sizes, key, rows };
    return dom.make();
  },
}));
vi.mock("@/test/stubs/herdr.ts", () => ({
  spaces: () => [{ active: true, folder: "/repo", machine: "host", id: "space" }],
  exec: async () => ({ code: 0, stdout: "", stderr: "" }),
  theme: () => ({}),
}));

const entry = (path: string, section: Section, extra: Partial<Entry> = {}): Entry => ({
  path,
  section,
  status: "M",
  fresh: false,
  add: 1,
  del: 0,
  ...extra,
});

function host(files: Entry[], collapsed: Record<string, boolean> = {}): ChangesHost {
  const focus = { is_focused: () => false };
  return {
    files,
    collapsed,
    hoveredFilePath: null,
    openTarget: undefined,
    context: JSON.stringify({ cwd: "/repo", on: "host", space: "space" }),
    root: "/repo",
    on: "host",
    limited: false,
    busy: false,
    note: null,
    sectionViewFocus: { changes: focus, staged: focus, conflicts: focus },
    openDiff: () => {},
  } as unknown as ChangesHost;
}

const describeRow = (row: ChangeListRow): string =>
  row.kind === "header"
    ? `header:${row.sectionKey}`
    : `file:${row.entry.section}:${row.entry.path}`;

test.each([
  {
    name: "empty files produce no rows",
    files: [] as Entry[],
    collapsed: {} as Record<string, boolean>,
    expected: [] as string[],
    expectedSizes: [] as number[],
  },
  {
    name: "sections render in conflicts, changes, staged order regardless of file order",
    files: [
      entry("staged.js", "staged"),
      entry("a.js", "changes"),
      entry("c1.js", "conflicts", { xy: "DU" }),
      entry("b.js", "changes"),
    ],
    collapsed: {},
    expected: [
      "header:conflicts",
      "file:conflicts:c1.js",
      "header:changes",
      "file:changes:a.js",
      "file:changes:b.js",
      "header:staged",
      "file:staged:staged.js",
    ],
    expectedSizes: [40, 24, 40, 24, 24, 40, 24],
  },
  {
    name: "collapsed sections keep only their header",
    files: [entry("a.js", "changes"), entry("staged.js", "staged")],
    collapsed: { changes: true },
    expected: ["header:changes", "header:staged", "file:staged:staged.js"],
    expectedSizes: [40, 40, 24],
  },
])("$name", ({ files, collapsed, expected, expectedSizes }) => {
  const rows = flattenChangeList(host(files, collapsed));
  assert.deepEqual(rows.map(describeRow), expected);
  assert.deepEqual(changeListRowSizes(rows), expectedSizes);
  assert.equal(new Set(rows.map(changeListRowKey)).size, rows.length);
});

test("change list keys are stable across file reordering and filtering", () => {
  const files = [entry("a/x.ts", "changes"), entry("a/x.ts", "staged"), entry("b/y.ts", "changes")];
  const keysOf = (list: Entry[]) => flattenChangeList(host(list)).map(changeListRowKey);
  const all = keysOf(files);
  assert.deepEqual(keysOf([...files].reverse()).sort(), [...all].sort());
  const filtered = keysOf([files[2]]);
  assert.ok(filtered.every((key) => all.includes(key)));
  assert.deepEqual(filtered, ["header-changes", "file-changes-b/y.ts"]);
});

test("changes virtual list builds only the requested range from 1005 rows", () => {
  const changes = Array.from({ length: 1000 }, (_, index) =>
    entry(`src/file-${index}.ts`, "changes"),
  );
  const files = [
    entry("staged.js", "staged"),
    ...changes,
    entry("c1.js", "conflicts", { xy: "UU" }),
  ];
  const cx = { notify() {}, stop_propagation() {} } as unknown as Context;
  ChangesList({ host: host(files), cx, rows: flattenChangeList(host(files)) });
  const list = captured.current;
  assert.ok(list, "virtual list rendered");
  assert.equal(list.id, "source-control--change-list");
  assert.equal(list.count, 1005);
  assert.equal(list.sizes.length, 1005);
  assert.equal(list.sizes[0], SOURCE_CONTROL__SECTION_HEADER_HEIGHT_PX);
  assert.equal(list.sizes[1], SOURCE_CONTROL__ROW_HEIGHT_PX);
  assert.equal(new Set(Array.from({ length: list.count }, (_, i) => list.key(i))).size, 1005);
  assert.equal(list.rows({ start: 0, end: 5 }).length, 5);
  assert.equal(list.rows({ start: 1000, end: 1005 }).length, 5);
  assert.equal(list.rows({ start: 4, end: 4 }).length, 0);
});

test("visible changes rows keep unique element ids", () => {
  const files = [
    entry("a.js", "changes"),
    entry("b.js", "changes"),
    entry("staged.js", "staged"),
    entry("c1.js", "conflicts", { xy: "DU" }),
  ];
  const cx = { notify() {}, stop_propagation() {} } as unknown as Context;
  ChangesList({ host: host(files), cx, rows: flattenChangeList(host(files)) });
  const list = captured.current;
  assert.ok(list, "virtual list rendered");
  const visible = list.rows({ start: 0, end: list.count });
  assert.equal(visible.length, 7);
  const ids: string[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      const node = value as { nodeId?: string; nodes?: unknown[] };
      if (node.nodeId) ids.push(node.nodeId);
      node.nodes?.forEach(walk);
    }
  };
  visible.forEach(walk);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
});
