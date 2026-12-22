import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  RESOURCE_MANAGER_COPY,
  terminalCountLabel,
  triggerTooltip,
} from "@/app/components/footer/resource-manager/resource-manager-copy";
import ResourceManagerButton, {
  pendingActionRef,
  pendingEndAllRef,
} from "@/app/components/footer/resource-manager/ResourceManagerButton.herdr";
import ResourceManagerEndTerminalsDialog from "@/app/components/footer/resource-manager/ResourceManagerEndTerminalsDialog.herdr";
import ResourceManagerDropdownMenu from "@/app/components/footer/resource-manager/ResourceManagerDropdownMenu.herdr";
import {
  ACTIONS_MENU_WIDTH_PX,
  actionsMenuPlacement,
  openResourceManagerActionsMenu,
} from "@/app/components/footer/resource-manager/resource-manager-actions-menu";
import ResourceManagerActionsDropdownMenu from "@/app/components/footer/resource-manager/ResourceManagerActionsDropdownMenu.herdr";
import { resourceManager, type ResourceSnapshot } from "@/app/services/workspace/resource-manager";
import {
  PRODUCT_ASSET__BOTTOM_BAR_MEMORY_STICK_SVG,
  PRODUCT_ASSET__TERMINAL_SVG,
} from "@/settings/definitions/product-assets";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  RESOURCE_MANAGER__CANCEL_END_BUTTON_ID,
  RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID,
  RESOURCE_MANAGER__KILL_ALL_ITEM_ID,
  RESOURCE_MANAGER__KILL_NON_AGENTS_ITEM_ID,
  RESOURCE_MANAGER__RESTART_DAEMON_ITEM_ID,
  RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX,
  RESOURCE_MANAGER__TRIGGER_ID,
  RESOURCE_MANAGER__TRIGGER_TOOLTIP_ID,
} from "@/settings/definitions/ui-ids/resource-manager-ids";
import {
  fakeCx,
  handler,
  resetHost,
  treeOf,
  world,
} from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const host = await import("@/test/app/components/footer/status-bar/host");
  return host.gpuiKit({ PathBuilder: { fill: () => recordedElement("path-builder") } });
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const host = await import("@/test/app/components/footer/status-bar/host");
  return host.gpuiBase({
    Tabs: { new: (id: string) => host.gpuiKit().div().id(id) },
    Tab: { new: (id: string) => host.gpuiKit().div().id(id) },
  });
});
vi.mock("@/test/stubs/herdr.ts", async () => {
  const host = await import("@/test/app/components/footer/status-bar/host");
  const api = host.herdr();
  return {
    ...api,
    agents: () => [],
    terminals: () => [],
    shared: (key: string) =>
      key === "projects.catalog.v1"
        ? [{ folder: "/repo/project", machine: null }]
        : api.shared(key),
  };
});
function renderTrigger(): string {
  vi.stubGlobal("window", { paint_path: () => recordedElement("tooltip-arrow") });
  try {
    return treeOf(new ResourceManagerButton().render());
  } finally {
    vi.unstubAllGlobals();
  }
}

const emptySnapshot: ResourceSnapshot = {
  observedAt: 1_000,
  terminalCount: 0,
  stale: false,
  capacity: 8_000_000,
  tracked: 2_000_000,
  app: { cpu: 2, memory: 1_000_000 },
  agents: { cpu: 1, memory: 500_000 },
  other: { cpu: 0, memory: 500_000 },
  rows: [
    { id: "app", name: "Herdr", kind: "app", metric: { cpu: 2, memory: 1_000_000 }, children: [] },
  ],
  terminals: [],
};

const copyRows = [
  ["resources", "Resources"],
  ["systemProcess", "System process"],
  ["projectProcesses", "Project processes"],
  ["refresh", "Refresh"],
  ["moreActions", "More actions"],
  ["killAll", "Kill all sessions…"],
  ["memory", "Memory"],
  ["agents", "Agents"],
  ["otherTerminals", "Other terminals"],
  ["name", "Name"],
  ["cpu", "CPU"],
  ["mem", "Mem"],
  ["noResources", "No workspaces or agents running"],
  ["unassigned", "Unassigned"],
  ["terminalOne", "{{count}} terminal session"],
  ["terminals", "{{count}} terminal sessions"],
  ["countUnavailable", "terminal count unavailable"],
  ["noSessions", "No terminal sessions yet."],
  ["groupedSessions", "Terminal sessions are grouped by workspace."],
  ["openToObserve", "Open Resources to observe terminal sessions."],
  ["stale", "Stale"],
  ["agentRunning", "Agent running"],
  ["present", "Present"],
  ["sessionsUnavailable", "Terminal sessions unavailable. The list may be stale."],
  ["openTerminal", "Open {{terminal}}"],
  ["goToTerminal", "Go to terminal"],
  ["endTerminal", "End {{terminal}}"],
  ["endThis", "End this terminal and its child processes."],
  ["endAllQuestion", "End all terminals?"],
  ["endAllWarning", "Ending these terminals stops their processes and can lose unsaved work."],
  ["endCount", "End {{count}}"],
  ["endAll", "End all"],
  ["thisSession", "this session"],
  [
    "unverifiable",
    "Unverifiable: the host could not confirm the result. The terminal may still be running.",
  ],
  ["clientAttached", "A client is now attached to this terminal. Refresh before trying again."],
  ["agentOwns", "An agent now owns this terminal. Refresh before trying again."],
  ["cancel", "Cancel"],
  ["killing", "Killing…"],
] as const;
test.for(copyRows)("resource-manager copy %s is exact", ([key, expected]) =>
  assert.equal(RESOURCE_MANAGER_COPY[key], expected),
);

test.each([
  [0, "0 terminal sessions", "No terminal sessions yet."],
  [1, "1 terminal session", "Terminal sessions are grouped by workspace."],
  [3, "3 terminal sessions", "Terminal sessions are grouped by workspace."],
  [null, "terminal count unavailable", "Open Resources to observe terminal sessions."],
] as const)("trigger tooltip for count %s", (count, summary, hint) => {
  const lines = triggerTooltip(count);
  assert.equal(terminalCountLabel(count), summary);
  assert.deepEqual(lines, [`Resource Manager, ${summary}`, hint]);
});

test.each([
  [0, "Resource Manager, 0 terminal sessions"],
  [1, "Resource Manager, 1 terminal session"],
  [3, "Resource Manager, 3 terminal sessions"],
] as const)("segment trigger is accessible for %s terminal sessions", (count, label) => {
  resetHost({
    spaces: [{ id: "space", folder: "/repo/project", machine: null, tabs: [{ id: "tab" }] }],
    panes: Array.from({ length: count }, (_, i) => ({
      terminal: `term-${i}`,
      tab: "tab",
      cwd: null,
      app: null,
      program: null,
    })),
  });
  const tree = renderTrigger();
  assert.ok(tree.includes(label));
  assert.ok(!tree.includes("MB"));
});

test("one trigger contains the memory icon, prompt glyph and count with an arrow tooltip", () => {
  resetHost();
  const tree = renderTrigger();
  const triggerStart = tree.indexOf(`["id",["${RESOURCE_MANAGER__TRIGGER_ID}"]]`);
  const memoryIcon = tree.indexOf(PRODUCT_ASSET__BOTTOM_BAR_MEMORY_STICK_SVG);
  const prompt = tree.indexOf(PRODUCT_ASSET__TERMINAL_SVG);
  const count = tree.indexOf('["child",["0"]]');
  const tooltipStart = tree.indexOf('["content",');
  assert.ok(tree.includes(`["id",["${RESOURCE_MANAGER__TRIGGER_TOOLTIP_ID}"]]`));
  assert.ok(tree.includes('["anchor",["bottom_center"]]'));
  assert.ok(triggerStart >= 0 && triggerStart < memoryIcon && memoryIcon < prompt);
  assert.ok(prompt < count && count < tooltipStart);
  assert.ok(tree.slice(tooltipStart).includes("tooltip-arrow"));
});

test.each([
  ['["h",[18]]', "the shared footer control height"],
  ['["items_center",[]]', "centered content"],
  ['["justify_center",[]]', "centered row"],
] as const)("resource trigger uses %s (%s)", (fragment) => {
  resetHost();
  const tree = renderTrigger();
  assert.ok(
    tree.slice(tree.indexOf(`["id",["${RESOURCE_MANAGER__TRIGGER_ID}"]]`)).includes(fragment),
  );
});

test("resource trigger root is the shared segment frame like the sibling segments", () => {
  resetHost();
  assert.ok(
    renderTrigger().startsWith('{"n":"h_flex","a":[],"c":[["size_full",[]],["items_center",[]],'),
  );
});

test("resource trigger is highlighted only while the panel is mounted", () => {
  resetHost();
  const activeColor = '["text_color",["#121212"]]';
  assert.ok(!renderTrigger().includes(activeColor));

  const panel = new ResourceManagerButton();
  world.props = { route: "resource-manager", overlay: "resource-panel" };
  panel.init(undefined, fakeCx() as Parameters<typeof panel.init>[1]);
  world.props = null;
  assert.ok(renderTrigger().includes(activeColor));

  panel.close();
  assert.ok(!renderTrigger().includes(activeColor));
});

test("segment trigger handles an unknown session count", () => {
  resetHost({
    spaces: [{ id: "space", folder: "/repo/project", machine: null, tabs: [{ id: "tab" }] }],
    panes: [{ terminal: "term-1", tab: "tab", cwd: null, app: null, program: null }],
  });
  resetHost();
  world.panes = (() => {
    throw new Error("host unavailable");
  }) as never;
  assert.ok(renderTrigger().includes("terminal count unavailable"));
});

test("popover shows memory breakdown and sorting controls without a PTYs tab", () => {
  resetHost();
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: emptySnapshot,
      actions: {
        sort: { column: "memory", direction: "desc" },
        onSort() {},
        onRefresh() {},
        onEndAll() {},
        onFocus() {},
        onEnd() {},
        ending: new Set(),
        onEndGroup() {},
        hoveredGroupId: null,
        focusedGroupRowId: null,
        onHoverGroup() {},
        onFocusGroupRow() {},
        error: null,
        collapsed: new Set(),
        onToggleRow() {},
        hoveredTerminalId: null,
        focusedTerminalRowId: null,
        onHoverTerminal() {},
        onFocusTerminalRow() {},
      },
    }),
  );
  assert.ok(!tree.includes("PTYs"));
  assert.ok(!tree.includes("resource-manager--tab-"));
  for (const text of [
    "Memory",
    "2 MB",
    "/ 8 MB",
    "Agents",
    "Other terminals",
    "Name",
    "CPU",
    "Mem",
    "Herdr",
    "Resources",
  ])
    assert.ok(tree.includes(text), text);
});

test("action confirmation reads its action through a fresh overlay view", () => {
  resetHost();
  const panel = new ResourceManagerButton();
  (panel as unknown as { chooseAction(action: string): void }).chooseAction("kill-non-agents");
  const spec = world.runs.find(([command]) => command === "openOverlay")?.[1];
  world.props = { ...(spec?.props as object), overlay: "confirm-9" };
  const tree = treeOf(new ResourceManagerButton().render());
  assert.ok(tree.includes("Kill all terminals except agents?"));
  assert.ok(tree.includes("Agent sessions keep running."));
});

test.each([
  {
    action: "kill-all",
    opensDialog: false,
    expected: [
      ["agent", false],
      ["shell", false],
    ],
    preseededError: "stale error",
    error: null,
  },
  {
    action: "kill-non-agents",
    opensDialog: true,
    expected: [["shell", true]],
    preseededError: "stale error",
    error: RESOURCE_MANAGER_COPY.agentOwns,
  },
] as const)("$action passes the ownership policy to each close", async (row) => {
  resetHost();
  const terminals = [
    {
      id: "agent",
      pane: "pane-agent",
      address: "term-agent",
      tab: "tab-agent",
      space: "space-agent",
      workspace: "Project",
      name: "agent",
      processId: 200,
      agent: true,
      app: null,
      program: null,
    },
    {
      id: "shell",
      pane: "pane-shell",
      address: "term-shell",
      tab: "tab-shell",
      space: "space-shell",
      workspace: "Project",
      name: "shell",
      processId: 300,
      agent: false,
      app: null,
      program: null,
    },
  ];
  const snapshot = { ...emptySnapshot, terminalCount: 2, terminals };
  const calls: [string, boolean][] = [];
  const refresh = vi.spyOn(resourceManager, "refresh").mockResolvedValue(snapshot);
  const end = vi
    .spyOn(resourceManager, "end")
    .mockImplementation(async (terminal, protectAgents) => {
      calls.push([terminal.id, protectAgents]);
      return row.action === "kill-non-agents" ? "agent-owns" : null;
    });
  const panel = new ResourceManagerButton();
  const internals = panel as unknown as {
    chooseAction(action: string): Promise<void>;
    confirmAction(): Promise<void>;
    error: string | null;
  };

  internals.error = row.preseededError;
  try {
    await internals.chooseAction(row.action);
    if (row.opensDialog) await internals.confirmAction();
    assert.deepEqual(calls, row.expected);
    assert.equal(internals.error, row.error);
    assert.equal(
      world.runs.some(([command]) => command === "openOverlay"),
      row.opensDialog,
    );
  } finally {
    end.mockRestore();
    refresh.mockRestore();
    resetHost();
  }
});
test.each([
  { action: "kill-all", route: "actions-menu", start: "chooseAction" },
  { action: "kill-non-agents", route: "action-confirm", start: "confirmAction" },
  { action: "end-all", route: "end-terminals-confirm", start: "confirmEndAll" },
] as const)("$action finishes ending terminals before closing its overlay", async (row) => {
  resetHost();
  const terminal = {
    id: "shell",
    pane: "pane-shell",
    address: "term-shell",
    tab: "tab-shell",
    space: "space-shell",
    workspace: "Project",
    name: "shell",
    processId: 300,
    agent: false,
    app: null,
    program: null,
  };
  const overlayClosed = () => world.runs.some(([command]) => command === "closeOverlay");
  const whileMounted = <T>(value: T) =>
    overlayClosed() ? new Promise<T>(() => {}) : Promise.resolve(value);
  const ended: string[] = [];
  const refresh = vi
    .spyOn(resourceManager, "refresh")
    .mockImplementation(() => whileMounted({ ...emptySnapshot, terminals: [terminal] }));
  const end = vi.spyOn(resourceManager, "end").mockImplementation(async (target) => {
    await whileMounted(null);
    ended.push(target.id);
    return null;
  });
  openResourceManagerActionsMenu();
  world.props = { route: row.route, overlay: "overlay-1" };
  pendingActionRef.current = row.action === "kill-non-agents" ? row.action : null;
  pendingEndAllRef.current = row.action === "end-all" ? [terminal] : [];
  const panel = new ResourceManagerButton() as unknown as Record<
    "chooseAction" | "confirmAction" | "confirmEndAll",
    (action: string) => Promise<void>
  >;

  try {
    void panel[row.start](row.action);
    await vi.waitFor(() => assert.ok(overlayClosed()));
    assert.deepEqual(ended, ["shell"]);
  } finally {
    end.mockRestore();
    refresh.mockRestore();
    resetHost();
  }
});

test.each([
  { route: "action-confirm", start: "confirmAction" },
  { route: "end-terminals-confirm", start: "confirmEndAll" },
] as const)("$start with nothing pending still closes its dialog", async (row) => {
  resetHost();
  world.props = { route: row.route, overlay: "overlay-1" };
  pendingActionRef.current = null;
  pendingEndAllRef.current = [];
  const panel = new ResourceManagerButton() as unknown as Record<
    typeof row.start,
    () => Promise<void>
  >;
  await panel[row.start]();
  assert.deepEqual(world.runs, [["closeOverlay", { id: "overlay-1" }]]);
  resetHost();
});

test("confirm dialog keeps its copy and runs once while the work is pending", async () => {
  resetHost();
  const refresh = vi
    .spyOn(resourceManager, "refresh")
    .mockImplementation(() => new Promise(() => {}));
  world.props = { route: "action-confirm", overlay: "overlay-1" };
  pendingActionRef.current = "kill-non-agents";
  const panel = new ResourceManagerButton();
  const internals = panel as unknown as { confirmAction(): Promise<void> };
  try {
    void internals.confirmAction();
    void internals.confirmAction();
    assert.ok(treeOf(panel.render()).includes("Kill all terminals except agents?"));
    assert.equal(refresh.mock.calls.length, 1);
    assert.deepEqual(world.runs, []);
  } finally {
    refresh.mockRestore();
    pendingActionRef.current = null;
    resetHost();
  }
});

test("popover without terminals shows only the app row", () => {
  resetHost();
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: { ...emptySnapshot, terminalCount: 0 },
      actions: {
        sort: { column: "memory", direction: "desc" },
        onSort() {},
        onRefresh() {},
        onEndAll() {},
        onFocus() {},
        onEnd() {},
        ending: new Set(),
        onEndGroup() {},
        hoveredGroupId: null,
        focusedGroupRowId: null,
        onHoverGroup() {},
        onFocusGroupRow() {},
        error: null,
        collapsed: new Set(),
        onToggleRow() {},
        hoveredTerminalId: null,
        focusedTerminalRowId: null,
        onHoverTerminal() {},
        onFocusTerminalRow() {},
      },
    }),
  );
  assert.ok(tree.includes("Herdr"));
  assert.ok(tree.includes("System process"));
  assert.ok(!tree.includes("Project processes"));
  assert.ok(!tree.includes("PTYs"));
  assert.ok(tree.includes('["h",[56]]'));
});

test("resource terminal rows group sessions and jump/end on hover, with confirmation copy", () => {
  resetHost();
  const terminal = {
    id: "term-1",
    pane: "pane-1",
    address: "term-1",
    tab: "tab-1",
    space: "space-1",
    workspace: "Project",
    name: "shell",
    processId: 200,
    agent: true,
    app: null,
    program: null,
  };
  const rows = [
    ...emptySnapshot.rows,
    {
      id: "space:space-1",
      name: "Project",
      kind: "workspace" as const,
      metric: { cpu: 1, memory: 2 },
      children: [
        {
          id: "terminal:term-1",
          name: "shell",
          kind: "agent" as const,
          metric: { cpu: 1, memory: 2 },
          children: [],
          terminal,
        },
      ],
    },
  ];
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: {
        ...emptySnapshot,
        terminalCount: 1,
        terminals: [terminal],
        rows,
      },
      actions: {
        sort: { column: "memory", direction: "desc" },
        onSort() {},
        onRefresh() {},
        onEndAll() {},
        onFocus() {},
        onEnd() {},
        ending: new Set(),
        onEndGroup() {},
        hoveredGroupId: null,
        focusedGroupRowId: null,
        onHoverGroup() {},
        onFocusGroupRow() {},
        error: null,
        collapsed: new Set(),
        onToggleRow() {},
        hoveredTerminalId: "term-1",
        focusedTerminalRowId: null,
        onHoverTerminal() {},
        onFocusTerminalRow() {},
      },
    }),
  );
  assert.ok(!tree.includes("PTYs"));
  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:term-1`));
  assert.ok(tree.includes('["accessibility_label",["Open shell"]]'));
  assert.ok(tree.includes('["accessibility_label",["End shell"]]'));
  for (const text of ["Project", "shell", "Go to terminal", "End"])
    assert.ok(tree.includes(text), text);
  assert.ok(tree.includes('["h",[141]]'));
  let confirmed = 0;
  let cancelled = 0;
  const confirmation = treeOf(
    ResourceManagerEndTerminalsDialog({
      terminals: [terminal],
      onConfirm: () => {
        confirmed++;
      },
      onCancel: () => {
        cancelled++;
      },
    }),
  );
  assert.ok(confirmation.includes("End all terminals?"));
  assert.ok(
    confirmation.includes(
      "Ending these terminals stops their processes and can lose unsaved work.",
    ),
  );
  assert.ok(confirmation.includes("Cancel"));
  handler("on_click", RESOURCE_MANAGER__CANCEL_END_BUTTON_ID)?.({}, { notify() {} } as never);
  assert.equal(cancelled, 1);
  assert.equal(confirmed, 0);
  handler("on_click", RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID)?.({}, { notify() {} } as never);
  assert.equal(confirmed, 1);
});

test("resource terminal actions are hidden until pointer hover or keyboard focus", () => {
  resetHost();
  let hoveredTerminalId: string | null = null;
  let focusedTerminalRowId: string | null = null;
  const terminal = {
    id: "term-hover",
    pane: "pane-hover",
    address: "term-hover",
    tab: "tab-hover",
    space: "space-hover",
    workspace: "Project",
    name: "shell",
    processId: 200,
    agent: false,
    app: null,
    program: null,
  };
  const rows = [
    ...emptySnapshot.rows,
    {
      id: "space:space-hover",
      name: "Project",
      kind: "workspace" as const,
      metric: { cpu: 1, memory: 2 },
      children: [
        {
          id: "terminal:term-hover",
          name: "shell",
          kind: "workspace" as const,
          metric: { cpu: 1, memory: 2 },
          children: [],
          terminal,
        },
      ],
    },
  ];
  const render = () =>
    treeOf(
      ResourceManagerDropdownMenu({
        snapshot: { ...emptySnapshot, terminalCount: 1, terminals: [terminal], rows },
        actions: {
          sort: { column: "memory", direction: "desc" },
          onSort() {},
          onRefresh() {},
          onEndAll() {},
          onFocus() {},
          onEnd() {},
          ending: new Set(),
          onEndGroup() {},
          hoveredGroupId: null,
          focusedGroupRowId: null,
          onHoverGroup() {},
          onFocusGroupRow() {},
          error: null,
          collapsed: new Set(),
          onToggleRow() {},
          hoveredTerminalId,
          focusedTerminalRowId,
          onHoverTerminal(id) {
            hoveredTerminalId = id;
          },
          onFocusTerminalRow(id) {
            focusedTerminalRowId = id;
          },
        },
      }),
    );
  assert.ok(!render().includes("Go to terminal"));
  handler("on_hover", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:term-hover`)?.(true, {
    notify() {},
  } as never);
  assert.ok(render().includes("Go to terminal"));
  hoveredTerminalId = null;
  handler("on_key_down", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:term-hover`)?.(
    { key: "tab", keystroke: "tab", modifiers: {} },
    { notify() {} } as never,
  );
  assert.ok(render().includes("Go to terminal"));
});

test("stale snapshot shows the stale indicator", () => {
  resetHost();
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: { ...emptySnapshot, stale: true, observedAt: 0, terminalCount: null },
      actions: {
        sort: { column: "memory", direction: "desc" },
        onSort() {},
        onRefresh() {},
        onEndAll() {},
        onFocus() {},
        onEnd() {},
        ending: new Set(),
        onEndGroup() {},
        hoveredGroupId: null,
        focusedGroupRowId: null,
        onHoverGroup() {},
        onFocusGroupRow() {},
        error: null,
        collapsed: new Set(),
        onToggleRow() {},
        hoveredTerminalId: null,
        focusedTerminalRowId: null,
        onHoverTerminal() {},
        onFocusTerminalRow() {},
      },
    }),
  );
  assert.ok(tree.includes("Stale"));
  assert.ok(tree.includes("Terminal sessions unavailable. The list may be stale."));
  assert.ok(!tree.includes("PTYs"));
});

test("CPU and memory headers toggle sorting and workspace rows expand", () => {
  resetHost();
  const child = {
    id: "terminal:term",
    name: "shell",
    kind: "workspace" as const,
    metric: { cpu: 1, memory: 2 },
    children: [],
  };
  const row = {
    id: "space:project",
    name: "Project",
    kind: "workspace" as const,
    metric: { cpu: 1, memory: 2 },
    children: [child],
  };
  let selected: "name" | "cpu" | "memory" | null = null;
  const actions = {
    sort: { column: "memory" as const, direction: "desc" as const },
    onSort(column: "name" | "cpu" | "memory") {
      selected = column;
    },
    onRefresh() {},
    onEndAll() {},
    onFocus() {},
    onEnd() {},
    ending: new Set<string>(),
    onEndGroup() {},
    hoveredGroupId: null,
    focusedGroupRowId: null,
    onHoverGroup() {},
    onFocusGroupRow() {},
    error: null,
    collapsed: new Set<string>(),
    onToggleRow() {},
    hoveredTerminalId: null,
    focusedTerminalRowId: null,
    onHoverTerminal() {},
    onFocusTerminalRow() {},
  };
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: { ...emptySnapshot, rows: [row], terminals: [] },
      actions,
    }),
  );
  assert.ok(tree.includes('["h",[84]]'));
  handler("on_click", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}sort-cpu`)?.({}, {
    notify() {},
  } as never);
  assert.equal(selected, "cpu");
  handler("on_key_down", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}sort-memory`)?.(
    { key: "space" },
    { notify() {} } as never,
  );
  assert.equal(selected, "memory");
  treeOf(
    ResourceManagerDropdownMenu({
      snapshot: { ...emptySnapshot, rows: [row], terminals: [] },
      actions,
    }),
  );
  handler("on_click", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}sort-name`)?.({}, {
    notify() {},
  } as never);
  assert.equal(selected, "name");
  let expanded = false;
  actions.onToggleRow = () => {
    expanded = true;
  };
  treeOf(
    ResourceManagerDropdownMenu({
      snapshot: { ...emptySnapshot, rows: [row], terminals: [] },
      actions,
    }),
  );
  handler("on_click", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:project`)?.({}, {
    notify() {},
  } as never);
  assert.equal(expanded, true);
  let toggleCount = 0;
  actions.onToggleRow = () => {
    toggleCount++;
  };
  treeOf(
    ResourceManagerDropdownMenu({
      snapshot: { ...emptySnapshot, rows: [row], terminals: [] },
      actions,
    }),
  );
  handler("on_key_down", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:project`)?.(
    { key: "enter" },
    { notify() {} } as never,
  );
  handler("on_key_down", `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:project`)?.(
    { key: "space" },
    { notify() {} } as never,
  );
  assert.equal(toggleCount, 2);
});

test("missing pane process ids keep app and total rows and omit daemon actions", () => {
  resetHost();
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: {
        ...emptySnapshot,
        terminalCount: 1,
        other: { cpu: null, memory: null },
        terminals: [
          {
            id: "term",
            pane: "pane",
            address: "term",
            tab: "tab",
            space: "",
            workspace: "",
            name: "",
            processId: null,
            agent: false,
          },
        ],
        rows: [
          {
            id: "app",
            name: "Herdr",
            kind: "app",
            metric: { cpu: 2, memory: 1_000_000 },
            children: [],
          },
          {
            id: "space:",
            name: "",
            kind: "workspace",
            metric: { cpu: null, memory: null },
            children: [],
          },
        ],
      },
      actions: {
        sort: { column: "memory", direction: "desc" },
        onSort() {},
        onRefresh() {},
        onEndAll() {},
        onFocus() {},
        onEnd() {},
        ending: new Set(),
        onEndGroup() {},
        hoveredGroupId: null,
        focusedGroupRowId: null,
        onHoverGroup() {},
        onFocusGroupRow() {},
        error: null,
        collapsed: new Set(),
        onToggleRow() {},
        hoveredTerminalId: null,
        focusedTerminalRowId: null,
        onHoverTerminal() {},
        onFocusTerminalRow() {},
      },
    }),
  );
  assert.ok(tree.includes("Herdr"));
  assert.ok(tree.includes("2 MB"));
  assert.ok(tree.includes("/ 8 MB"));
  assert.ok(!tree.includes("Restart local daemon"));
});

test("actions menu offers daemon restart and both kill scopes", () => {
  resetHost();
  const selected: string[] = [];
  const tree = treeOf(
    ResourceManagerActionsDropdownMenu({ onSelect: (action) => selected.push(action) }),
  );
  for (const label of [
    "Restart local daemon…",
    "Kill all sessions",
    "Kill all terminals (except agents)…",
  ])
    assert.ok(tree.includes(label), label);
  assert.ok(tree.includes(`["w",[${ACTIONS_MENU_WIDTH_PX}]]`));
  for (const [id, action] of [
    [RESOURCE_MANAGER__RESTART_DAEMON_ITEM_ID, "restart-daemon"],
    [RESOURCE_MANAGER__KILL_ALL_ITEM_ID, "kill-all"],
    [RESOURCE_MANAGER__KILL_NON_AGENTS_ITEM_ID, "kill-non-agents"],
  ] as const)
    handler("on_click", id)?.({}, { notify() {} } as never);
  assert.deepEqual(selected, ["restart-daemon", "kill-all", "kill-non-agents"]);
});
test("only Kill all sessions… carries Orca's destructive color", () => {
  resetHost();
  const tree = treeOf(ResourceManagerActionsDropdownMenu({ onSelect: () => {} }));

  assert.equal(tree.split('["text_color",["#ff6568"]]').length - 1, 2);
});

test.for([
  [
    "below, right edges aligned",
    { x: 900, y: 100, width: 24, height: 24 },
    { width: 1280, height: 800 },
    { x: 604, y: 128 },
  ],
  [
    "flips above near the bottom",
    { x: 900, y: 760, width: 24, height: 24 },
    { width: 1280, height: 800 },
    { x: 604, y: 664 },
  ],
  [
    "clamped at the left edge",
    { x: 20, y: 100, width: 24, height: 24 },
    { width: 1280, height: 800 },
    { x: 8, y: 128 },
  ],
  ["no trigger: top right", null, { width: 1280, height: 800 }, { x: 952, y: 8 }],
] as const)("actions menu placement: %s", ([, trigger, viewport, expected]) => {
  assert.deepEqual(
    actionsMenuPlacement(trigger, { width: ACTIONS_MENU_WIDTH_PX, height: 92 }, viewport),
    expected,
  );
});
test("End all opens its confirmation by route, whatever id Herdr gives the overlay", () => {
  resetHost();
  const view = new ResourceManagerButton();
  const terminal = {
    id: "term-1",
    pane: "pane-1",
    address: "term-1",
    tab: "tab-1",
    space: "space-1",
    workspace: "Project",
    name: "shell",
    processId: 200,
    agent: false,
  };
  (view as unknown as { snapshot: ResourceSnapshot }).snapshot = {
    ...emptySnapshot,
    terminalCount: 1,
    terminals: [terminal],
  };
  (view as unknown as { askEndAll(): void }).askEndAll();
  const spec = world.runs.find(([command]) => command === "openOverlay")?.[1];
  assert.equal((spec?.props as { route?: string }).route, "end-terminals-confirm");

  world.props = { ...(spec?.props as object), overlay: "native-dialog-12" };
  assert.ok(treeOf(new ResourceManagerButton().render()).includes("End all terminals?"));
  handler("on_click", RESOURCE_MANAGER__CANCEL_END_BUTTON_ID)?.({}, { notify() {} } as never);
  assert.deepEqual(world.runs.at(-1), ["closeOverlay", { id: "native-dialog-12" }]);
});

test("the panel opens as a footer panel and redraws through each callback's own context", async () => {
  resetHost();
  renderTrigger();
  handler("on_click", RESOURCE_MANAGER__TRIGGER_ID)?.({}, { notify() {} } as never);
  const spec = world.runs.find(([command]) => command === "openOverlay")?.[1];
  assert.equal(spec?.key, "resource-manager");
  assert.equal(spec?.frame, "none");
  assert.equal(spec?.width, 416);

  world.props = {
    route: "resource-manager",
    overlay: "native-popup-4",
    panelWidth: 416,
    panelHeight: 500,
  };
  const jobs: Array<(cx: unknown) => Promise<void>> = [];
  const ticks: Array<(cx: unknown) => void> = [];
  const panel = new ResourceManagerButton();
  panel.init(undefined, {
    spawn: (job: (cx: unknown) => Promise<void>) => jobs.push(job),
    timer: {
      every: (_ms: number, tick: (cx: unknown) => void) => {
        ticks.push(tick);
        return { cancel() {} };
      },
    },
    notify() {
      throw new Error("the init context must not be kept for later redraws");
    },
  } as never);
  let redrawn = 0;
  await jobs[0]?.({ notify: () => redrawn++ });
  assert.equal(redrawn, 1);

  assert.match(treeOf(panel.render()), /\["max_h",\[500\]\]/);
  panel.close();
});
