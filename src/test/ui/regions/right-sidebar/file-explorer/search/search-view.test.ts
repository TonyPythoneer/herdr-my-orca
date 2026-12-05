import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { Element } from "../../../../../stubs/gpui-kit.ts";
import { ContentSearch } from "../../../../../../apis/system/files/search.js";
import {
  contentSearchFiltersRow,
  contentSearchInputRow,
  contentSearchStatus,
} from "../../../../../../ui/regions/right-sidebar/file-explorer/search-view.js";
import { recordedElement } from "../../../../../stubs/gpui-recording.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../../../support/agent-config-runtime.js";

type RecordedNode = { n: string; a: unknown[]; c: [string, unknown[]][] };
type TestSearch = ContentSearch & {
  query: { value: () => string; set_value: (value: string) => void };
  include: { value: () => string; set_value: (value: string) => void };
  exclude: { value: () => string; set_value: (value: string) => void };
};

vi.mock("../../../../../stubs/gpui-kit.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../stubs/gpui-kit.ts")>()),
  div: () => recordedElement("div"),
  svg: (path: string) => recordedElement("svg", path),
}));
vi.mock("../../../../../stubs/gpui-base.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../stubs/gpui-base.ts")>()),
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
  Input: { new: (state: unknown) => recordedElement("Input", state) },
}));

const theme = new Proxy({}, { get: () => "#112233" }) as never;

afterEach(() => clearAgentConfigRuntime());

function searchState(query = ""): TestSearch {
  const input = (value = "") => {
    let current = value;
    return { value: () => current, set_value: (next: string) => (current = next) };
  };
  return Object.assign(new ContentSearch(), {
    query: input(query),
    include: input(),
    exclude: input(),
  });
}

function nodes(value: unknown): RecordedNode[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object") return [];
  const node = value as Partial<RecordedNode>;
  if (typeof node.n === "string" && Array.isArray(node.c))
    return [node as RecordedNode, ...node.c.flatMap(([, args]) => nodes(args))];
  return Object.values(value).flatMap(nodes);
}

function node(element: Element): RecordedNode {
  return Reflect.get(element, "__node") as RecordedNode;
}

function nodeText(element: Element): string | undefined {
  return node(element).c.find(([method]) => method === "child")?.[1][0] as string | undefined;
}

function labels(element: Element): string[] {
  return nodes(node(element))
    .flatMap((item) => item.c.filter(([method]) => method === "accessibility_label"))
    .map(([, args]) => args[0] as string);
}

test.each([
  ["host error", "regex parse error", null, false, "regex parse error"],
  [
    "empty results",
    null,
    { totalMatches: 0, fileCount: 0, files: [], truncated: false },
    false,
    "No results. Try another search or adjust your filters.",
  ],
  ["pending search", null, null, true, null],
  ["no query yet", null, null, false, null],
] as const)("content Search status renders %s", (_case, error, hits, searching, expected) => {
  setAgentConfigRuntime({ key: "search-status", argv: [] });
  const search = Object.assign(searchState(), { error, hits, searching });
  const status = contentSearchStatus(search, theme);
  assert.equal(status ? nodeText(status as Element) : null, expected);
});

test("content Search exposes an accessible input and keyboard-operable controls", () => {
  const runtime = setAgentConfigRuntime({ key: "search-input", argv: [] });
  const search = searchState("needle");
  const row = contentSearchInputRow(search, theme, (icon) => icon, true, "contents");
  const context = { notify() {}, stop_propagation() {} };
  const clearId = "files--search-clear-button-contents";
  const clear = runtime.handlers.find(
    ([event, , id]) => event === "on_click" && id === clearId,
  )?.[1];
  const caseToggle = runtime.handlers.find(
    ([event, , id]) => event === "on_key_down" && id === "files-case",
  )?.[1];

  assert.ok(labels(row).includes("Search file contents"));
  assert.ok(labels(row).includes("Match Case"));
  assert.ok(labels(row).includes("Match Whole Word"));
  assert.ok(labels(row).includes("Use Regular Expression"));
  assert.ok(labels(row).includes("Clear content search"));
  assert.ok(clear);
  assert.ok(caseToggle);
  caseToggle({ key: "enter" }, context);
  clear({}, context);

  assert.equal(search.caseSensitive, true);
  assert.equal(search.query.value(), "");
});

test("search details toggle reveals labeled include and exclude fields", () => {
  const runtime = setAgentConfigRuntime({ key: "search-filters", argv: [] });
  const search = searchState();
  const toggleId = "files--filters-toggle-button";
  contentSearchFiltersRow(search, theme, true);
  const toggle = runtime.handlers.find(
    ([event, , id]) => event === "on_click" && id === toggleId,
  )?.[1];
  assert.ok(toggle);
  toggle({}, { notify() {} });

  const fields = contentSearchFiltersRow(search, theme, true);
  assert.ok(labels(fields).includes("files to include"));
  assert.ok(labels(fields).includes("files to exclude"));
});
