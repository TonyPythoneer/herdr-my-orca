import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  handler,
  nodeOf,
  resetHost,
  type RecordedNode,
} from "@/test/support/agent-config-test-host";
import {
  agentListOwner,
  agentSettingsOpen,
  leftSidebarUsageStatsRail,
  usageStatsOpen,
} from "@/app/components/left-sidebar/agent-list-host";
import {
  USAGE_STATS__PROVIDER_INDICATOR_ID_PREFIX,
  USAGE_STATS__PROVIDER_OPTION_ID_PREFIX,
  USAGE_STATS__PROVIDER_RAIL_ID,
  USAGE_STATS__PROVIDER_TOOLTIP_ID_PREFIX,
} from "@/settings/definitions/ui-ids/usage-stats-ids";
import {
  USAGE_STATS__RAIL_KEY,
  USAGE_STATS__SCOPE_KEY,
} from "@/settings/definitions/usage-stats-storage";
import * as SidebarUI from "@/settings/ui-settings/agent-settings/sidebar";

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/test/stubs/gpui-base")>()),
  ScrollHandle: { new: () => ({}) },
}));

type TestGlobal = typeof globalThis & {
  __herdrShared?: (key: string) => unknown;
  __herdrSetShared?: (key: string, value: unknown) => void;
  __herdrLayout?: () => unknown;
};

const host = globalThis as TestGlobal;

const RAIL = [
  { key: "all", name: "All providers", label: "All providers, 150 (100.0%) · 2 sessions" },
  { key: "claude", name: "Claude Code", label: "Claude Code, 100 (66.7%) · 1 sessions" },
  { key: "codex", name: "Codex", label: "Codex, 50 (33.3%) · 1 sessions" },
];

let shared: Record<string, unknown>;

function nodes(value: unknown): RecordedNode[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("c" in value)) return [];
  const node = value as RecordedNode;
  return [node, ...node.c.flatMap(([, args]) => nodes(args))];
}

const idOf = (node: RecordedNode): string | undefined =>
  node.c.find(([method]) => method === "id")?.[1][0] as string | undefined;

function drawRail(): RecordedNode[] {
  return nodes(nodeOf(leftSidebarUsageStatsRail({ agentList: agentListOwner() })));
}

function indicatorHeight(all: RecordedNode[], key: string): unknown {
  const indicator = all.find(
    (node) => idOf(node) === `${USAGE_STATS__PROVIDER_INDICATOR_ID_PREFIX}${key}`,
  );
  return indicator?.c.find(([method]) => method === "h")?.[1][0];
}

beforeEach(() => {
  vi.stubGlobal("window", {
    paint_path: (path: unknown, color: unknown) => recordedElement("path", path, color),
  });
  resetHost();
  shared = {};
  host.__herdrShared = (key) => shared[key];
  host.__herdrSetShared = (key, value) => {
    shared[key] = value;
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete host.__herdrShared;
  delete host.__herdrSetShared;
  delete host.__herdrLayout;
});

test.each([
  ["usage-stats-page", true, true, false],
  ["usage-stats-page", false, false, false],
  ["agent-settings-page", true, false, true],
  ["terminal-page", true, false, false],
] as const)(
  "with %s active and the nav hidden=%s the stats rail shows=%s and the agent rail shows=%s",
  (active, navHidden, stats, agents) => {
    host.__herdrLayout = () => ({
      children: [
        { id: "left-sidebar-navigation", hidden: navHidden },
        { id: "main-content", active },
      ],
    });
    assert.equal(usageStatsOpen(), stats);
    assert.equal(agentSettingsOpen(), agents);
  },
);

test.each([
  ["nothing published yet", undefined, undefined, ["all"], "all"],
  ["published agents", RAIL, undefined, ["all", "claude", "codex"], "all"],
  ["a selected agent", RAIL, "codex", ["all", "claude", "codex"], "codex"],
  ["a stale selection", RAIL, "pi", ["all", "claude", "codex"], "all"],
] as const)(
  "with %s the rail lists All first and marks one entry",
  (_case, rail, scope, keys, on) => {
    shared[USAGE_STATS__RAIL_KEY] = rail;
    shared[USAGE_STATS__SCOPE_KEY] = scope;
    const all = drawRail();
    assert.ok(all.some((node) => idOf(node) === USAGE_STATS__PROVIDER_RAIL_ID));
    const options = all
      .map(idOf)
      .filter((id): id is string =>
        Boolean(id?.startsWith(USAGE_STATS__PROVIDER_OPTION_ID_PREFIX)),
      );
    assert.deepEqual(
      options,
      keys.map((key) => `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}${key}`),
    );
    for (const key of keys)
      assert.equal(
        indicatorHeight(all, key),
        key === on
          ? SidebarUI.SELECTION_INDICATOR__SELECTED_HEIGHT_PX
          : SidebarUI.SELECTION_INDICATOR__IDLE_HEIGHT_PX,
        key,
      );
  },
);

test("the All entry is inside the group as an All text glyph", () => {
  shared[USAGE_STATS__RAIL_KEY] = RAIL;
  const all = drawRail();
  const option = all.find((node) => idOf(node) === `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}all`);
  assert.ok(option, "missing All option");
  const glyphTexts = nodes(option).flatMap((node) =>
    node.c.flatMap(([method, args]) =>
      method === "child" && typeof args[0] === "string" ? [args[0]] : [],
    ),
  );
  assert.deepEqual(glyphTexts, ["All"]);
  assert.equal(JSON.stringify(option).includes("chart-column"), false);
  assert.ok(
    all.some(
      (node) =>
        node.c.find(([method]) => method === "h")?.[1][0] ===
        RAIL.length * SidebarUI.ROW__HEIGHT_PX,
    ),
    "group height counts the All row",
  );
});

test("every rail entry carries its usage label and clicking it selects that scope", () => {
  shared[USAGE_STATS__RAIL_KEY] = RAIL;
  const all = drawRail();
  for (const row of RAIL) {
    const option = all.find(
      (node) => idOf(node) === `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}${row.key}`,
    );
    assert.equal(option?.c.find(([method]) => method === "accessibility_label")?.[1][0], row.label);
  }
  const click = handler(`${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}codex`, "on_click");
  assert.ok(click, "missing click handler for codex");
  click({}, { notify() {} });
  assert.equal(shared[USAGE_STATS__SCOPE_KEY], "codex");
});

const callArg = (node: RecordedNode, method: string): unknown =>
  node.c.find(([name]) => name === method)?.[1][0];

test.each(RAIL.map((row) => [row.key, row.name, row.label] as const))(
  "hovering the %s rail entry opens an arrowed popup to its right that shows only %s",
  (key, name, label) => {
    shared[USAGE_STATS__RAIL_KEY] = RAIL;
    const all = drawRail();
    const card = all.find(
      (node) =>
        node.n === "HoverCard" && node.a[0] === `${USAGE_STATS__PROVIDER_TOOLTIP_ID_PREFIX}${key}`,
    );
    assert.ok(card, `missing popup for ${key}`);
    assert.equal(callArg(card, "anchor"), "left_center");
    const popup = nodes(callArg(card, "content"));
    const texts = popup.flatMap((node) =>
      node.c.flatMap(([method, args]) =>
        method === "child" && typeof args[0] === "string" ? [args[0]] : [],
      ),
    );
    assert.deepEqual(texts, [name]);
    assert.deepEqual(
      nodes(popup.find((node) => node.n === "path")?.a[0])
        .flatMap((node) => node.c)
        .find(([method]) => method === "add_polygon")?.[1][0],
      [
        ["100%", "0%"],
        ["100%", "100%"],
        ["0%", "50%"],
      ],
    );
    const option = all.find(
      (node) => idOf(node) === `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}${key}`,
    );
    assert.ok(option, `missing option for ${key}`);
    assert.equal(callArg(option, "accessibility_label"), label);
    assert.equal(callArg(option, "tooltip"), undefined);
  },
);
