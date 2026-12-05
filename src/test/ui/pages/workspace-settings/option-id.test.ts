import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import { callsOf } from "../../../stubs/gpui-kit.ts";
import Nav from "../../../../ui/pages/workspace-settings/native-workspace-settings.ts";
import { WORKSPACE_OPTIONS__OPTION_ID_PREFIX } from "../../../../config/definitions/ui-ids/workspace-settings-ids.ts";
import { duplicateRecordedIds } from "../../components/recorded-ids.js";

type Theme = Parameters<Nav["menuRow"]>[2];

const host = vi.hoisted(() => ({ machines: [] as Array<{ name: string | null }> }));

vi.mock("../../../stubs/herdr.ts", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    machines: () => host.machines,
    pickFolder: () => Promise.resolve("/new"),
  };
});

vi.mock("../../../stubs/gpui-base.ts", async () => {
  const kit = await import("../../../stubs/gpui-kit.ts");
  return { h_flex: () => kit.div(), v_flex: () => kit.div() };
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

function fixture() {
  const store = new Map<string, string>();
  globalThis.localStorage = memoryStorage(store);
  globalThis.__herdrSpaces = () => [{ machine: null }, { machine: "remote" }];
  globalThis.__herdrProps = () => ({});
  globalThis.__herdrShared = () => undefined;
  globalThis.__herdrSetShared = () => {};
  globalThis.__herdrLayout = () => ({ children: [{ id: "left-sidebar", size: { px: 120 } }] });
  globalThis.__herdrRun = undefined;
  globalThis.__herdrCloseOverlay = undefined;
  const cx = { notify() {} };
  return { nav: new Nav(), cx, store };
}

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

function rowId(row: Parameters<Nav["menuRow"]>[0], nav: Nav, index = 0): string | undefined {
  const rendered = nav.menuRow(row, index, theme);
  const calls = callsOf(rendered);
  const idCalls = calls.filter(([name]) => name === "id");
  return idCalls.length > 0 ? (idCalls[0][1] as string[])[0] : undefined;
}

test("hosts page non-gap rows have unique ids", () => {
  const { nav } = fixture();
  host.machines = [{ name: "remote" }];
  const rows = nav.pageRows("hosts");
  const ids = rows.map((row) => rowId(row, nav)).filter((id): id is string => id !== undefined);
  assert.equal(new Set(ids).size, ids.length, "duplicate ids on hosts page");
});

test("projects page non-gap rows have unique ids", () => {
  const { nav } = fixture();
  const rows = nav.pageRows("projects");
  const ids = rows.map((row) => rowId(row, nav)).filter((id): id is string => id !== undefined);
  assert.equal(new Set(ids).size, ids.length, "duplicate ids on projects page");
});

test("sort page non-gap rows have unique ids", () => {
  const { nav } = fixture();
  const rows = nav.pageRows("sort");
  const ids = rows.map((row) => rowId(row, nav)).filter((id): id is string => id !== undefined);
  assert.equal(new Set(ids).size, ids.length, "duplicate ids on sort page");
});

test("workspace option IDs use the workspace-options scope and stable field identities", () => {
  assert.equal(WORKSPACE_OPTIONS__OPTION_ID_PREFIX, "workspace-options--option-");
  const { nav } = fixture();
  const row = {
    kind: "host",
    host: "remote&project=workspace",
    label: "Remote",
  } satisfies Parameters<Nav["menuRow"]>[0];
  const id = rowId(row, nav);
  assert.match(id ?? "", /^workspace-options--option-/);
  assert.equal(rowId(row, nav, 10), id);
});

test("workspace option IDs keep delimiter-containing fields distinct", () => {
  const { nav } = fixture();
  const host = {
    kind: "host",
    host: "remote&project=workspace",
    label: "Remote",
  } satisfies Parameters<Nav["menuRow"]>[0];
  const splitFields = {
    kind: "host",
    host: "remote",
    project: "workspace",
    label: "Remote",
  } satisfies Parameters<Nav["menuRow"]>[0];
  assert.notEqual(rowId(host, nav), rowId(splitFields, nav));
});

test("projectOrder page non-gap rows have unique ids", () => {
  const { nav } = fixture();
  const rows = nav.pageRows("projectOrder");
  const ids = rows.map((row) => rowId(row, nav)).filter((id): id is string => id !== undefined);
  assert.equal(new Set(ids).size, ids.length, "duplicate ids on projectOrder page");
});

test("host filter controls keep distinct IDs and apply only their own choice", () => {
  const { nav, cx, store } = fixture();
  host.machines = [{ name: "remote" }];
  const rows = nav.pageRows("hosts");
  const all = rows.find((row) => row.kind === "hostAll");
  const remote = rows.find((row) => row.kind === "host" && row.host === "remote");
  assert.ok(all && remote);
  const record = (row: typeof all, index: number) => ({
    n: "div",
    c: callsOf(nav.menuRow(row, index, theme)) as [string, unknown[]][],
  });
  const allControl = record(all, rows.indexOf(all));
  const remoteControl = record(remote, rows.indexOf(remote));
  assert.deepEqual(
    duplicateRecordedIds({
      c: [
        ["child", [allControl]],
        ["child", [remoteControl]],
      ],
    }),
    [],
  );
  const activate = (node: typeof allControl) => {
    const handler = node.c.find(([name]) => name === "on_click")?.[1][0];
    assert.equal(typeof handler, "function");
    (handler as (event: unknown, cx: object) => void)({}, cx);
  };

  activate(remoteControl);
  assert.notEqual(JSON.parse(store.get(OPTIONS_KEY) ?? "{}").visibleWorkspaceHostIds, null);
  activate(allControl);
  assert.equal(JSON.parse(store.get(OPTIONS_KEY) ?? "{}").visibleWorkspaceHostIds, null);
});
