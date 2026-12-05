import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { Element } from "../../../../../stubs/gpui-kit.ts";
import {
  contentSearchResultRows,
  contentSearchSummary,
} from "../../../../../../ui/regions/right-sidebar/file-explorer/search-results.js";
import type { SearchResults } from "../../../../../../apis/system/files/text-search.js";
import { recordedElement } from "../../../../../stubs/gpui-recording.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../../../support/agent-config-runtime.js";

type RecordedNode = { n: string; a: unknown[]; c: [string, unknown[]][] };

vi.mock("../../../../../stubs/gpui-kit.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../stubs/gpui-kit.ts")>()),
  div: () => recordedElement("div"),
  h_flex: () => recordedElement("h_flex"),
  svg: (path: string) => recordedElement("svg", path),
}));
vi.mock("../../../../../stubs/gpui-base.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../stubs/gpui-base.ts")>()),
  h_flex: () => recordedElement("h_flex"),
}));

const theme = new Proxy({}, { get: () => "#112233" }) as never;
const hits: SearchResults = {
  totalMatches: 1,
  fileCount: 1,
  files: [{ path: "src/app.ts", matches: [{ line: 4, column: 9, text: "needle" }] }],
  truncated: false,
};

afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

function node(element: Element): RecordedNode {
  return Reflect.get(element, "__node") as RecordedNode;
}

function nodeId(element: Element): string | undefined {
  const id = node(element).c.find(([method]) => method === "id");
  return id?.[1][0] as string | undefined;
}

function nodeText(element: Element): string | undefined {
  const child = node(element).c.find(([method]) => method === "child");
  return child?.[1][0] as string | undefined;
}

function isKeyboardFocusable(element: Element): boolean {
  return node(element).c.some(([method, args]) => method === "tab_index" && args[0] === 0);
}

test("content search summary names the result and file counts", () => {
  const summary = contentSearchSummary(hits, theme) as Element;

  assert.equal(nodeId(summary), "files--search-summary");
  assert.equal(nodeText(summary), "1 result in 1 file");
});

test("content search rows preserve stable IDs and their independent actions", () => {
  const runtime = setAgentConfigRuntime({ key: "search-view", argv: [] });
  const collapsed: [string, boolean][] = [];
  const opened: string[] = [];
  const rows = contentSearchResultRows({
    hits,
    collapsed: new Set(),
    theme,
    fade: (color) => color,
    fileIcon: () => "file-code",
    assetPath: (icon) => icon,
    onCollapseChange: (path, nextState, cx) => {
      collapsed.push([path, nextState]);
      cx.notify();
    },
    onOpenMatch: (path) => opened.push(path),
  }) as Element[];
  const fileId = "files--search-file-result-src/app.ts";
  const matchId = "files--search-match-result-src/app.ts-4-9";

  assert.deepEqual(rows.map(nodeId), [fileId, matchId]);
  assert.equal(
    node(rows[0]).c.find(([method]) => method === "accessibility_label")?.[1][0],
    "Collapse src/app.ts",
  );
  assert.equal(
    node(rows[1]).c.find(([method]) => method === "accessibility_label")?.[1][0],
    "Open src/app.ts, line 4",
  );
  assert.ok(rows.every(isKeyboardFocusable));

  const context = { notify() {}, stop_propagation() {} };
  const fileClick = runtime.handlers.find(([, , id]) => id === fileId)?.[1];
  const matchClick = runtime.handlers.find(([, , id]) => id === matchId)?.[1];
  const fileKey = runtime.handlers.find(
    ([event, , id]) => event === "on_key_down" && id === fileId,
  )?.[1];
  const matchKey = runtime.handlers.find(
    ([event, , id]) => event === "on_key_down" && id === matchId,
  )?.[1];
  assert.ok(fileClick);
  assert.ok(matchClick);
  assert.ok(fileKey);
  assert.ok(matchKey);
  fileClick({}, context);
  matchClick({}, context);
  fileKey({ key: "enter" }, context);
  matchKey({ key: "space" }, context);

  assert.deepEqual(collapsed, [
    ["src/app.ts", true],
    ["src/app.ts", true],
  ]);
  assert.deepEqual(opened, ["src/app.ts", "src/app.ts"]);
});

test("collapsed content search files hide their matches", () => {
  const rows = contentSearchResultRows({
    hits,
    collapsed: new Set(["src/app.ts"]),
    theme,
    fade: (color) => color,
    fileIcon: () => "file-code",
    assetPath: (icon) => icon,
    onCollapseChange() {},
    onOpenMatch() {},
  }) as Element[];

  assert.deepEqual(rows.map(nodeId), ["files--search-file-result-src/app.ts"]);
});
