import { APP_PREFIX } from "@/settings/definitions/app";
import { beforeEach, it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { ScrollHandle } from "@/test/stubs/gpui-base";
import { handler, resetHost, type RecordedNode } from "@/test/support/agent-config-test-host";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import AgentListItem from "@/app/components/left-sidebar/AgentListItem.herdr";
import AgentListView from "@/app/components/left-sidebar/AgentListView.herdr";
import type {
  ProviderRow,
  AgentListOwner,
  AgentListTheme,
} from "@/app/components/left-sidebar/agent-list-view";
import type { AgentListRow } from "@/app/components/left-sidebar/agent-list";

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    ...(await importOriginal<typeof import("@/test/stubs/gpui-base")>()),
    ScrollHandle: { new: () => ({}) },
    Link: { new: (id: string) => recordedElement("Link", id) },
  };
});

const t: AgentListTheme = {
  accent: "#accent",
  blocked: "#blocked",
  border: "#border",
  dim: "#dim",
  done: "#done",
  foreground: "#foreground",
  hover: "#hover",
  muted: "#muted",
  raised: "#raised",
  ring: "#ring",
  surface: "#surface",
};

type Log = { selected: string[]; toggled: string[]; notified: number; stopped: number };

let log: Log;

const cx = () => ({
  notify: () => {
    log.notified += 1;
  },
  stop_propagation: () => {
    log.stopped += 1;
  },
});

const owner = (over: Partial<AgentListOwner> = {}): AgentListOwner => ({
  hoveredAgentId: null,
  agentListSelection: "global",
  litellmEnabled: false,
  officialAgentListScroll: ScrollHandle.new(),
  unofficialAgentListScroll: ScrollHandle.new(),
  providerAgentListScroll: ScrollHandle.new(),
  selectAgentList: (key) => {
    log.selected.push(key);
  },
  toggleEnabled: (row) => {
    log.toggled.push(row.key);
  },
  ...over,
});

const fire = (id: string | undefined, key: string, ...args: unknown[]) => {
  const fn = handler(id, key);
  assert.ok(fn, `${key} on ${id}`);
  return fn(...args);
};

const asNode = (value: unknown): unknown => (value as { __node?: unknown } | null)?.__node ?? value;

const isNode = (value: unknown): value is RecordedNode =>
  typeof value === "object" && value !== null && "n" in value && "c" in value;

const nodesIn = (value: unknown): RecordedNode[] => {
  if (Array.isArray(value)) return value.flatMap(nodesIn);
  const node = asNode(value);
  if (!isNode(node)) return [];
  return [node, ...node.c.flatMap(([, args]) => nodesIn(args))];
};

const idOf = (node: RecordedNode): string | undefined => {
  const id = node.c.find(([name]) => name === "id")?.[1][0];
  return typeof id === "string" ? id : undefined;
};

const ids = (value: unknown): string[] => {
  assert.deepEqual(duplicateRecordedIds(value), []);
  return nodesIn(value)
    .map(idOf)
    .filter((id): id is string => id !== undefined);
};

const hasCall = (value: unknown, method: string, arg?: unknown): boolean =>
  nodesIn(value).some((node) =>
    node.c.some(([name, args]) => name === method && (arg === undefined || args[0] === arg)),
  );

const labelOf = (value: unknown, id: string): unknown => {
  const node = nodesIn(value).find((candidate) => idOf(candidate) === id);
  assert.ok(node, id);
  return node.c.find(([name]) => name === "accessibility_label")?.[1][0];
};

const agents: AgentListRow[] = [
  { key: "codex", name: "Codex", installed: false, homepage: "https://example.com/codex" },
  { key: "claude", name: "Claude", installed: true, enabled: true },
];
const unofficial: AgentListRow[] = [
  {
    key: "freebuff",
    name: "FreeBuff CLI",
    icon: `mods/${APP_PREFIX}/assets/freebuff--tab-dropdown.svg`,
    installed: false,
    enabled: false,
  },
];

beforeEach(() => {
  resetHost();
  log = { selected: [], toggled: [], notified: 0, stopped: 0 };
});

it("the rail lists Global, then installed agents, then missing agents in each group", () => {
  const view = AgentListView({ owner: owner(), official: [...agents], unofficial, providers: [] });
  const order = ids(view);
  const at = (id: string) => order.indexOf(id);
  assert.ok(at("agent-settings--select-global") < at("agent-settings--select-agent-claude"));
  assert.ok(at("agent-settings--select-agent-claude") < at("agent-settings--select-agent-codex"));
  assert.ok(at("agent-settings--select-agent-codex") < at("agent-settings--select-agent-freebuff"));
  assert.ok(
    at("agent-settings--add-more-selection-provider") > at("agent-settings--select-agent-freebuff"),
  );
});

it("a group caps at five and a half rows and scrolls only when it overflows", () => {
  const many: AgentListRow[] = Array.from({ length: 6 }, (_, i) => ({
    key: `agent${i}`,
    name: `Agent ${i}`,
    installed: true,
    enabled: true,
  }));
  const overflowing = AgentListView({
    owner: owner(),
    official: many,
    unofficial: [],
    providers: [],
  });
  assert.ok(hasCall(overflowing, "overflow_y_scroll"));
  assert.ok(hasCall(overflowing, "h", 330));
  const fitting = AgentListView({
    owner: owner(),
    official: many.slice(0, 2),
    unofficial: [],
    providers: [],
  });
  assert.ok(!hasCall(fitting, "overflow_y_scroll"));
  assert.ok(hasCall(fitting, "h", 120));
});

it("a closed group folds its list and labels its folder to expand", () => {
  const view = AgentListView({
    owner: owner({ officialAgentListOpen: false }),
    official: agents,
    unofficial: [],
    providers: [],
  });
  assert.equal(labelOf(view, "agent-settings--group-trigger-official"), "Expand Official");
  assert.equal(labelOf(view, "agent-settings--group-trigger-unofficial"), "Collapse Unofficial");
  assert.ok(hasCall(view, "h", 0));
});

it("clicking a folder flips its open state and asks for a redraw", () => {
  const state = owner();
  AgentListView({ owner: state, official: agents, unofficial, providers: [] });
  fire("agent-settings--group-trigger-official", "on_click", undefined, cx());
  assert.equal(state.officialAgentListOpen, false);
  fire("agent-settings--group-trigger-unofficial", "on_click", undefined, cx());
  assert.equal(state.unofficialAgentListOpen, false);
  fire("agent-settings--group-trigger-model-providers", "on_click", undefined, cx());
  assert.equal(state.providerAgentListOpen, false);
  assert.equal(log.notified, 3);
});

it("a provider group lists each provider with its health, icon and an add button", () => {
  const providers: ProviderRow[] = [
    { id: "p1", name: "Acme", health: "healthy", iconPath: "/home/icons/acme.png" },
    { id: "p2", name: "", health: "checking", iconPath: `mods/${APP_PREFIX}/assets/p2.png` },
    { id: "p3", health: "unhealthy" },
    { id: "p4", health: "surprising" },
    { id: "p5", health: null },
  ];
  const view = AgentListView({
    owner: owner({ litellmEnabled: true }),
    official: [],
    unofficial: [],
    providers,
  });
  assert.equal(labelOf(view, "agent-settings--select-provider-p1"), "Acme · Healthy");
  assert.equal(labelOf(view, "agent-settings--select-provider-p2"), "Model provider · Checking");
  assert.equal(labelOf(view, "agent-settings--select-provider-p3"), "Model provider · Unhealthy");
  assert.equal(labelOf(view, "agent-settings--select-provider-p4"), "Model provider · Not checked");
  assert.equal(labelOf(view, "agent-settings--select-provider-p5"), "Model provider · Not checked");
  assert.equal(labelOf(view, "agent-settings--add-more-selection-provider"), "Add model provider");
  assert.ok(hasCall(view, "bg", "#done"));
  assert.ok(hasCall(view, "bg", "#blocked"));
  assert.ok(nodesIn(view).some((n) => n.n === "image" && n.a[0] === "icons/acme.png"));
  assert.ok(
    nodesIn(view).some((n) => n.n === "image" && n.a[0] === `mods/${APP_PREFIX}/assets/p2.png`),
  );
  assert.ok(
    nodesIn(view).some(
      (n) => n.n === "svg" && n.a[0] === `mods/${APP_PREFIX}/assets/hard-drive.svg`,
    ),
  );
  assert.ok(hasCall(view, "right", 2));
  assert.ok(hasCall(view, "bottom", 2));
});

it("agent tiles and the Global gear select their agent through their handlers", () => {
  AgentListItem({ owner: owner(), row: { key: "global" } });
  fire(undefined, "on_click", undefined, cx());
  AgentListItem({ owner: owner(), row: agents[1] });
  fire("agent-settings--select-agent-claude", "on_click", undefined, cx());
  assert.deepEqual(log.selected, ["global", "claude"]);
});

it("provider rows select themselves and the add button through their handlers", () => {
  AgentListView({
    owner: owner(),
    official: [],
    unofficial: [],
    providers: [{ id: "p1", name: "Acme" }],
  });
  fire("agent-settings--select-provider-p1", "on_click", undefined, cx());
  fire("agent-settings--add-more-selection-provider", "on_click", undefined, cx());
  assert.deepEqual(log.selected, ["provider:p1", "provider-action:add"]);
});

it("hover tracks one row at a time and ignores a leave from a row that is not hovered", () => {
  const state = owner();
  AgentListView({ owner: state, official: agents, unofficial: [], providers: [{ id: "p1" }] });
  fire("agent-settings--agent-row-claude", "on_hover", true, cx());
  assert.equal(state.hoveredAgentId, "claude");
  assert.equal(log.notified, 1);
  fire("agent-settings--agent-row-claude", "on_hover", true, cx());
  assert.equal(log.notified, 1);
  fire("agent-settings--agent-row-codex", "on_hover", false, cx());
  assert.equal(state.hoveredAgentId, "claude");
  assert.equal(log.notified, 1);
  fire("agent-settings--agent-row-claude", "on_hover", false, cx());
  assert.equal(state.hoveredAgentId, null);
  assert.equal(log.notified, 2);
  fire("agent-settings--provider-row-p1", "on_hover", true, cx());
  assert.equal(state.hoveredAgentId, "provider:p1");
});

it("the switch reports its own hover, toggles the agent and stops the click", () => {
  const state = owner();
  AgentListItem({ owner: state, row: agents[1] });
  fire("agent-settings--agent-enable-switch-claude", "on_hover", true, cx());
  assert.equal(state.agentListControlHover, "claude");
  fire("agent-settings--agent-enable-switch-claude", "on_hover", true, cx());
  assert.equal(log.notified, 1);
  fire("agent-settings--agent-enable-switch-claude", "on_hover", false, cx());
  assert.equal(state.agentListControlHover, null);
  fire("agent-settings--agent-enable-switch-claude", "on_click", undefined, cx());
  assert.deepEqual(log.toggled, ["claude"]);
  assert.equal(log.stopped, 1);
});

it("the logo and the switch of one agent each run only their own action", () => {
  AgentListItem({ owner: owner(), row: agents[1] });
  fire("agent-settings--select-agent-claude", "on_click", undefined, cx());
  assert.deepEqual(log.selected, ["claude"]);
  assert.deepEqual(log.toggled, []);
  fire("agent-settings--agent-enable-switch-claude", "on_click", undefined, cx());
  assert.deepEqual(log.selected, ["claude"]);
  assert.deepEqual(log.toggled, ["claude"]);
  assert.equal(log.stopped, 1);
});

it("an install control without a homepage selects its agent and stops the click", () => {
  AgentListItem({
    owner: owner(),
    row: { key: "freebuff", name: "FreeBuff CLI", installed: false },
  });
  fire("agent-settings--sidebar-install-agent-freebuff", "on_click", undefined, cx());
  assert.deepEqual(log.selected, ["freebuff"]);
  assert.equal(log.stopped, 1);
});

it("an install control with a homepage links to it and reports its hover", () => {
  const state = owner();
  const view = AgentListItem({ owner: state, row: agents[0] });
  assert.ok(
    nodesIn(view).some(
      (n) => n.n === "Link" && n.a[0] === "agent-settings--sidebar-install-agent-codex",
    ),
  );
  assert.ok(hasCall(view, "href", "https://example.com/codex"));
  fire(undefined, "on_hover", true, cx());
  assert.equal(state.agentListControlHover, "codex");
});

it("a row without an installed flag draws no control", () => {
  const view = AgentListItem({ owner: owner(), row: { key: "unknown", name: "Unknown" } });
  assert.ok(!hasCall(view, "role", "switch"));
  assert.ok(!ids(view).some((id) => id.startsWith("agent-settings--sidebar-install-agent-")));
});

it("an installed row with a tint draws its icon as an svg and an uninstalled one dims", () => {
  const tinted = AgentListItem({
    owner: owner(),
    row: {
      key: "tinted",
      name: "Tinted",
      installed: true,
      icon: `mods/${APP_PREFIX}/assets/t.svg`,
      tint: true,
    },
  });
  assert.ok(
    nodesIn(tinted).some((n) => n.n === "svg" && n.a[0] === `mods/${APP_PREFIX}/assets/t.svg`),
  );
  const dim = AgentListItem({ owner: owner(), row: { key: "dim", name: "Dim", installed: false } });
  assert.ok(hasCall(dim, "opacity", 0.45));
  const plain = AgentListItem({
    owner: owner(),
    row: { key: "plain", name: "plain", installed: true },
  });
  assert.ok(hasCall(plain, "child", "P"));
});

it("the Global row never shows the LiteLLM badge; non-global rows show it when enabled", () => {
  const off = AgentListItem({ owner: owner(), row: { key: "global" } });
  assert.ok(!hasCall(off, "tooltip", "LiteLLM enabled"));
  const on = AgentListItem({ owner: owner({ litellmEnabled: true }), row: { key: "global" } });
  assert.ok(!hasCall(on, "tooltip", "LiteLLM enabled"));
  const agentOff = AgentListItem({ owner: owner(), row: { key: "codex", name: "Codex" } });
  assert.ok(!hasCall(agentOff, "tooltip", "LiteLLM enabled"));
  const agentOn = AgentListItem({
    owner: owner({ litellmEnabled: true }),
    row: { key: "codex", name: "Codex" },
  });
  assert.ok(
    nodesIn(agentOn).some((n) =>
      n.c.some(([name, args]) => name === "tooltip" && args[0] === "LiteLLM enabled"),
    ),
  );
});

it("the agent availability switch hit target matches the rendered track", () => {
  const view = AgentListView({ owner: owner(), official: agents, unofficial: [], providers: [] });
  const root = nodesIn(view).find(
    (node) => idOf(node) === "agent-settings--agent-enable-switch-claude",
  );
  assert.ok(root);
  const dimension = (node: RecordedNode, name: string) =>
    node.c.find(([method]) => method === name)?.[1][0];
  assert.equal(dimension(root, "w"), 27);
  assert.equal(dimension(root, "h"), 17);
  assert.equal(dimension(root, "top"), 38);
  const track = nodesIn(root).find(
    (node) => node !== root && dimension(node, "w") === 27 && dimension(node, "h") === 17,
  );
  assert.ok(track);
});

it("agent, provider and global selection IDs stay independent across list changes", () => {
  const providerRows: ProviderRow[] = [
    { id: "claude", name: "Claude provider" },
    { id: "global", name: "Global provider" },
  ];
  const selectionIds = [
    "agent-settings--select-global",
    "agent-settings--select-agent-claude",
    "agent-settings--select-provider-claude",
    "agent-settings--select-provider-global",
    "agent-settings--add-more-selection-provider",
  ];
  const assertSelections = (view: unknown) => {
    const renderedIds = ids(view);
    for (const id of selectionIds) {
      assert.equal(renderedIds.filter((candidate) => candidate === id).length, 1, id);
    }
  };
  assertSelections(
    AgentListView({ owner: owner(), official: agents, unofficial, providers: providerRows }),
  );
  resetHost();
  const changed = AgentListView({
    owner: owner(),
    official: [{ ...agents[1], name: "Renamed Claude" }],
    unofficial: [],
    providers: [{ id: "inserted", name: "Inserted" }, ...providerRows.toReversed()],
  });
  assertSelections(changed);
  assert.ok(!ids(changed).includes("agent-settings--select-agent-codex"));

  fire("agent-settings--select-agent-claude", "on_click", undefined, cx());
  fire("agent-settings--select-provider-claude", "on_click", undefined, cx());
  fire("agent-settings--select-provider-global", "on_click", undefined, cx());
  fire("agent-settings--add-more-selection-provider", "on_click", undefined, cx());
  assert.deepEqual(log.selected, [
    "claude",
    "provider:claude",
    "provider:global",
    "provider-action:add",
  ]);
});

it("the sidebar disambiguates row, indicator and action identities for overlapping domain keys", () => {
  const agent = { key: "provider-same", name: "Agent", installed: true, enabled: true };
  const view = AgentListView({
    owner: owner(),
    official: [agent, { key: "global", name: "Duplicate Global" }],
    unofficial: [agent, { key: "same", name: "Same agent", installed: true }],
    providers: [{ id: "same" }, { id: "same" }, { id: "global" }],
  });
  const rendered = ids(view);
  assert.equal(new Set(rendered).size, rendered.length);
  for (const id of [
    "agent-settings--global-row",
    "agent-settings--agent-row-provider-same",
    "agent-settings--provider-row-same",
    "agent-settings--select-agent-same",
    "agent-settings--select-provider-same",
    "agent-settings--select-provider-global",
    "agent-settings--add-more-selection-provider",
    "agent-settings--agent-enable-switch-provider-same",
  ])
    assert.ok(rendered.includes(id), id);
});

it("moving over the provider group updates only its own drag and releasing ends the drag", () => {
  const drag = (group: "providers" | "unofficial") => ({
    group,
    key: "p1",
    base: ["p1", "p2"],
    pressOffset: 0,
    pointerY: 4,
  });
  const providers: ProviderRow[] = [
    { id: "p1", health: "healthy" },
    { id: "p2", health: "healthy" },
  ];
  const matching = owner({ agentListDrag: drag("providers") } as Partial<AgentListOwner>);
  AgentListView({ owner: matching, official: [], unofficial: [], providers });
  fire(
    "agent-settings--group-panel-model-providers",
    "on_mouse_move",
    {
      local_position: { y: 20 },
    },
    cx(),
  );
  assert.equal((matching.agentListDrag as { pointerY: number }).pointerY, 20);
  assert.equal(log.notified, 1);

  const other = owner({ agentListDrag: drag("unofficial") } as Partial<AgentListOwner>);
  AgentListView({ owner: other, official: [], unofficial: [], providers });
  fire(
    "agent-settings--group-panel-model-providers",
    "on_mouse_move",
    {
      local_position: { y: 40 },
    },
    cx(),
  );
  assert.equal((other.agentListDrag as { pointerY: number }).pointerY, 4);

  AgentListView({ owner: matching, official: [], unofficial: [], providers });
  fire("agent-settings--group-panel-model-providers", "on_mouse_up", {}, cx());
  assert.equal(matching.agentListDrag, null);
  assert.equal(log.notified, 2);
});
