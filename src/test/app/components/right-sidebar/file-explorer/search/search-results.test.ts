import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { Element } from "@/test/stubs/gpui-kit";
import {
  contentSearchResultRows,
  contentSearchSummary,
} from "@/app/components/right-sidebar/file-explorer/search-results";
import type { SearchResults } from "@/app/apis/system/files/text-search";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";

type RecordedNode = { n: string; a: unknown[]; c: [string, unknown[]][] };

vi.mock("@/test/stubs/gpui-kit.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/test/stubs/gpui-kit")>()),
  div: () => recordedElement("div"),
  h_flex: () => recordedElement("h_flex"),
  svg: (path: string) => recordedElement("svg", path),
}));
vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/test/stubs/gpui-base")>()),
  h_flex: () => recordedElement("h_flex"),
}));

const theme = new Proxy({}, { get: () => "#112233" }) as never;
const hits: SearchResults = {
  totalMatches: 1,
  fileCount: 1,
  files: [{ path: "src/app.tsx", matches: [{ line: 4, column: 9, text: "needle" }] }],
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
  const fileId = "files--search-file-result-src/app.tsx";
  const matchId = "files--search-match-result-src/app.tsx-4-9";

  assert.deepEqual(rows.map(nodeId), [fileId, matchId]);
  assert.equal(
    node(rows[0]).c.find(([method]) => method === "accessibility_label")?.[1][0],
    "Collapse src/app.tsx",
  );
  assert.equal(
    node(rows[1]).c.find(([method]) => method === "accessibility_label")?.[1][0],
    "Open src/app.tsx, line 4",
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
    ["src/app.tsx", true],
    ["src/app.tsx", true],
  ]);
  assert.deepEqual(opened, ["src/app.tsx", "src/app.tsx"]);
});

test("collapsed content search files hide their matches", () => {
  const rows = contentSearchResultRows({
    hits,
    collapsed: new Set(["src/app.tsx"]),
    theme,
    fade: (color) => color,
    fileIcon: () => "file-code",
    assetPath: (icon) => icon,
    onCollapseChange() {},
    onOpenMatch() {},
  }) as Element[];

  assert.deepEqual(rows.map(nodeId), ["files--search-file-result-src/app.tsx"]);
});
