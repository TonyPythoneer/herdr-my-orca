import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "gpui-kit";
import type { AgentInfo } from "herdr";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { recordedElement } from "../../../stubs/gpui-recording.js";
import { duplicateRecordedIds } from "../recorded-ids.js";
import { workspaceCard } from "../../../../declarative-ui/definitions/left-sidebar/workspace-card.js";
import type {
  SidebarCardOwner,
  SidebarTheme,
} from "../../../../declarative-ui/definitions/left-sidebar/sidebar-projects-types.js";
import type { PlanRow, Workspace } from "../../../../services/worktrees/worktree-plan.js";
import {
  SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX,
} from "../../../../config/definitions/ui-ids/sidebar-projects-ids.js";

const herdr = vi.hoisted(() => ({
  agents: [] as AgentInfo[],
  spaces: [] as Workspace[],
  run: vi.fn((..._args: unknown[]) => null),
}));

vi.mock("herdr", () => ({
  agents: () => herdr.agents,
  spaces: () => herdr.spaces,
  run: (...args: unknown[]) => herdr.run(...args),
  shared: () => null,
}));

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };
type Button = "left" | "right";
type Handler = (event: unknown, cx: Context) => unknown;
type Rendered = {
  root: Rec;
  runtime: AgentConfigRuntime;
  owner: SidebarCardOwner;
  position: number;
};
type FakeCx = { stopped: boolean; stop_propagation(): void; notify(): void };

const THEME: SidebarTheme = {
  accent: "#010101",
  ansi: "#020202",
  ansi2: "#030303",
  blocked: "#040404",
  border: "#050505",
  chrome: "#060606",
  dim: "#070707",
  done: "#080808",
  foreground: "#090909",
  hover: "#0a0a0a",
  muted: "#0b0b0b",
  raised: "#0c0c0c",
  ring: "#0d0d0d",
  surface: "#0e0e0e",
};

const workspaces: Record<string, Workspace> = {
  alpha: { id: "ws-alpha", name: "alpha", folder: "/repos/alpha", named: true },
  beta: { id: "ws-beta", name: "beta", folder: "/repos/beta", named: true },
  gamma: { id: "ws-gamma", name: "gamma", folder: "/repos/gamma", named: true },
};

const CARD_ID = `${SIDEBAR_PROJECTS__SPACE_ID_PREFIX}ws-beta`;
const UNREAD_ID = `${SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX}ws-beta`;
const AGENTS_ID = `${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}ws-beta`;
const PRESS = { click_count: 1 };
const DOUBLE_PRESS = { click_count: 2 };

function agentIn(w: Workspace): AgentInfo {
  return {
    address: `${w.id}-agent`,
    pane: `${w.id}-pane`,
    space: w.id,
    space_name: w.name ?? "",
    tab: `${w.id}-tab`,
    tab_index: 0,
    tab_name: "main",
    status: "working",
    app: "codex",
    program: {
      key: "codex",
      name: "codex",
      icon: null,
      tint: false,
      tile: null,
      color: null,
    },
    title: "codex",
    pane_name: null,
    seq: 1,
    pinned: false,
    focused: false,
  };
}

function isRec(value: unknown): value is Rec {
  return typeof value === "object" && value !== null && "n" in value && "c" in value;
}

function nodesOf(value: unknown, out: Rec[] = []): Rec[] {
  if (Array.isArray(value)) value.forEach((item) => nodesOf(item, out));
  else if (isRec(value)) {
    out.push(value);
    for (const [, args] of value.c) nodesOf(args, out);
  }
  return out;
}

function idsOf(root: Rec): string[] {
  return nodesOf(root).flatMap((node) =>
    node.c.flatMap(([call, args]) =>
      call === "id" && typeof args[0] === "string" ? [args[0]] : [],
    ),
  );
}

function indicatorEdge(root: Rec): "top" | "bottom" | undefined {
  const edgeCall = (edge: "top" | "bottom") =>
    nodesOf(root).some((node) => node.c.some(([call, args]) => call === edge && args[0] === -6));
  if (edgeCall("bottom")) return "bottom";
  if (edgeCall("top")) return "top";
  return undefined;
}

function ownerFor(order: string[]): SidebarCardOwner {
  return {
    fs: { modal: false } as unknown as SidebarCardOwner["fs"],
    expandedAgents: new Set(),
    statusIndicatorColumnHot: null,
    unread: new Set(),
    pressedWorkspaceId: null,
    dropTargetWorkspaceId: null,
    rowIndex: new Map(order.map((id, index) => [workspaces[id]?.id ?? id, index])),
    hoveredTipId: null,
    toggleAgents: vi.fn(),
    toggleUnread: vi.fn(),
    notify: vi.fn(),
    menu: vi.fn(),
    reviewOf: () => null,
    pullRequestStatusBadge: () =>
      recordedElement("pull-request-badge") as unknown as ReturnType<
        SidebarCardOwner["pullRequestStatusBadge"]
      >,
  };
}

function cardFor(
  order: string[],
  key: string,
  options: {
    agents?: boolean;
    expanded?: boolean;
    dragging?: { pressed: string; over: string };
  } = {},
): Rendered {
  const w = workspaces[key];
  const owner = ownerFor(order);
  if (options.expanded) owner.expandedAgents.add(w.id);
  if (options.dragging) {
    owner.pressedWorkspaceId = workspaces[options.dragging.pressed]?.id ?? null;
    owner.dropTargetWorkspaceId = workspaces[options.dragging.over]?.id ?? null;
  }
  const row: PlanRow & { pos: number } = { w, g: null, pos: order.indexOf(key) };
  const mine = options.agents ? [agentIn(w)] : [];
  const runtime = setAgentConfigRuntime({ key: "workspace-card", argv: [] });
  const element = workspaceCard(owner, row, THEME, [], mine);
  const root = (element as unknown as { __node: Rec }).__node;
  assert.deepEqual(duplicateRecordedIds(root), []);
  return {
    root,
    runtime,
    owner,
    position: row.pos,
  };
}

function expectedIds(w: Workspace, agents: boolean): string[] {
  return [
    `${SIDEBAR_PROJECTS__SPACE_ID_PREFIX}${w.id}`,
    `${SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX}${w.id}`,
    ...(agents ? [`${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}${w.id}`] : []),
  ];
}

function fakeCx(): FakeCx {
  const cx: FakeCx = {
    stopped: false,
    stop_propagation: () => {
      cx.stopped = true;
    },
    notify: () => undefined,
  };
  return cx;
}

function handlerFor(
  rendered: Rendered,
  id: string,
  key: string,
  button?: Button,
): Handler | undefined {
  const node = nodesOf(rendered.root).find((n) =>
    n.c.some(([call, args]) => call === "id" && args[0] === id),
  );
  if (!node) return undefined;
  const buttons = node.c.filter(([call]) => call === key).map(([, args]) => args[0]);
  const index = button === undefined ? 0 : buttons.indexOf(button);
  if (index < 0 || index >= buttons.length) return undefined;
  const registered = rendered.runtime.handlers.filter(
    ([name, , owner]) => name === key && owner === id,
  );
  assert.equal(registered.length, buttons.length, `${key} registrations on ${id}`);
  return registered[index]?.[1] as Handler;
}

function bubble(
  rendered: Rendered,
  path: string[],
  key: string,
  event: unknown,
  button?: Button,
): FakeCx {
  const cx = fakeCx();
  for (const id of path) {
    if (cx.stopped) break;
    handlerFor(rendered, id, key, button)?.(event, cx as unknown as Context);
  }
  return cx;
}

function assertRenderedWithin(rendered: Rendered, childId: string): void {
  assert.ok(
    nodesOf(rendered.root).some((node) =>
      node.c.some(([call, args]) => call === "id" && args[0] === childId),
    ),
    `${childId} is rendered inside the card`,
  );
}

beforeEach(() => {
  herdr.agents = [];
  herdr.run.mockClear();
});

afterEach(() => {
  clearAgentConfigRuntime();
});

test("a workspace keeps its card and child ids when sibling workspaces are reordered", () => {
  const before = cardFor(["alpha", "beta", "gamma"], "beta", { agents: true });
  const reordered = cardFor(["beta", "gamma", "alpha"], "beta", { agents: true });

  assert.notEqual(before.position, reordered.position);
  assert.deepEqual(idsOf(before.root), expectedIds(workspaces.beta, true));
  assert.deepEqual(idsOf(reordered.root), idsOf(before.root));
});

test("a workspace keeps its card and child ids when sibling workspaces are removed", () => {
  const before = cardFor(["alpha", "beta", "gamma"], "beta", { agents: true });
  const afterRemoval = cardFor(["beta"], "beta", { agents: true });

  assert.deepEqual(idsOf(afterRemoval.root), idsOf(before.root));
});

test("the same workspace keeps its ids while its row position changes", () => {
  const first = cardFor(["alpha", "beta"], "beta");
  const moved = cardFor(["beta", "alpha"], "beta");

  assert.notEqual(first.position, moved.position);
  assert.deepEqual(idsOf(moved.root), idsOf(first.root));
  assert.deepEqual(idsOf(first.root), expectedIds(workspaces.beta, false));
});

test("different workspaces never share a card or child id", () => {
  const alpha = idsOf(cardFor(["alpha", "beta"], "alpha", { agents: true }).root);
  const beta = idsOf(cardFor(["alpha", "beta"], "beta", { agents: true }).root);

  for (const id of alpha) assert.equal(beta.includes(id), false, `${id} must stay unique`);
});

test("the agents trigger id appears only while the workspace has agents", () => {
  const withoutAgents = idsOf(cardFor(["alpha", "beta"], "beta").root);
  const withAgents = idsOf(cardFor(["alpha", "beta"], "beta", { agents: true }).root);

  assert.equal(withoutAgents.includes(`${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}ws-beta`), false);
  assert.equal(withAgents.includes(`${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}ws-beta`), true);
});

test("reordering moves the drop indicator but not the card's identity", () => {
  const dragging = { pressed: "alpha", over: "beta" };

  const sourceAbove = cardFor(["alpha", "beta", "gamma"], "beta", { dragging });
  const sourceBelow = cardFor(["beta", "gamma", "alpha"], "beta", { dragging });

  assert.equal(indicatorEdge(sourceAbove.root), "bottom");
  assert.equal(indicatorEdge(sourceBelow.root), "top");
  assert.deepEqual(idsOf(sourceBelow.root), idsOf(sourceAbove.root));
});

test("the dispatcher reaches the card's own press and release handlers when nothing stops them", () => {
  const rendered = cardFor(["alpha", "beta"], "beta");

  const cx = bubble(rendered, [CARD_ID], "on_mouse_down", PRESS, "left");
  assert.equal(cx.stopped, false);
  assert.equal(rendered.owner.pressedWorkspaceId, "ws-beta");

  bubble(rendered, [CARD_ID], "on_mouse_up", DOUBLE_PRESS, "left");
  assert.deepEqual(herdr.run.mock.calls, [["space.rename", { id: "ws-beta" }]]);
});

test("agents trigger click calls only its own callback and stops propagation", () => {
  const rendered = cardFor(["alpha", "beta"], "beta", { agents: true });
  assertRenderedWithin(rendered, AGENTS_ID);

  const cx = bubble(rendered, [AGENTS_ID, CARD_ID], "on_click", {});

  const toggle = vi.mocked(rendered.owner.toggleAgents);
  assert.equal(toggle.mock.calls.length, 1);
  assert.equal(toggle.mock.calls[0]?.[0], "ws-beta");
  assert.equal(toggle.mock.calls[0]?.[1], cx);
  assert.equal(cx.stopped, true);
  assert.equal(vi.mocked(rendered.owner.toggleUnread).mock.calls.length, 0);
  assert.equal(vi.mocked(rendered.owner.menu).mock.calls.length, 0);
  assert.equal(herdr.run.mock.calls.length, 0);
});

test("agents trigger press and release never reach the card's press, select or rename actions", () => {
  const rendered = cardFor(["alpha", "beta"], "beta", { agents: true });

  const down = bubble(rendered, [AGENTS_ID, CARD_ID], "on_mouse_down", PRESS, "left");
  const up = bubble(rendered, [AGENTS_ID, CARD_ID], "on_mouse_up", DOUBLE_PRESS, "left");

  assert.equal(down.stopped, true);
  assert.equal(up.stopped, true);
  assert.equal(rendered.owner.pressedWorkspaceId, null);
  assert.equal(vi.mocked(rendered.owner.notify).mock.calls.length, 0);
  assert.equal(herdr.run.mock.calls.length, 0);
  assert.equal(vi.mocked(rendered.owner.toggleAgents).mock.calls.length, 0);
});

test("a right press on the agents trigger still reaches the card menu (current behavior, unchanged)", () => {
  const rendered = cardFor(["alpha", "beta"], "beta", { agents: true });

  const cx = bubble(rendered, [AGENTS_ID, CARD_ID], "on_mouse_down", PRESS, "right");

  assert.equal(cx.stopped, false);
  const menu = vi.mocked(rendered.owner.menu);
  assert.equal(menu.mock.calls.length, 1);
  assert.equal(menu.mock.calls[0]?.[0], workspaces.beta);
  assert.equal(vi.mocked(rendered.owner.toggleAgents).mock.calls.length, 0);
});

test("card mouse move updates the drag-over target and never opens the menu", () => {
  const rendered = cardFor(["alpha", "beta"], "beta");
  const { owner } = rendered;
  owner.pressedWorkspaceId = "ws-alpha";
  herdr.spaces = [{ id: "ws-alpha", machine: null }];

  const cx = fakeCx();
  handlerFor(rendered, CARD_ID, "on_mouse_move")?.({} as unknown, cx as unknown as Context);

  assert.equal(owner.dropTargetWorkspaceId, "ws-beta");
  assert.equal(vi.mocked(owner.notify).mock.calls.length, 1);
  assert.equal(vi.mocked(owner.menu).mock.calls.length, 0);
  assert.equal(herdr.run.mock.calls.length, 0);
});

test("unread control click calls only its own callback and stops propagation", () => {
  const rendered = cardFor(["alpha", "beta"], "beta");
  assertRenderedWithin(rendered, UNREAD_ID);

  const cx = bubble(rendered, [UNREAD_ID, CARD_ID], "on_click", {});

  const toggle = vi.mocked(rendered.owner.toggleUnread);
  assert.equal(toggle.mock.calls.length, 1);
  assert.equal(toggle.mock.calls[0]?.[0], "ws-beta");
  assert.equal(toggle.mock.calls[0]?.[1], cx);
  assert.equal(cx.stopped, true);
  assert.equal(vi.mocked(rendered.owner.toggleAgents).mock.calls.length, 0);
  assert.equal(vi.mocked(rendered.owner.menu).mock.calls.length, 0);
  assert.equal(herdr.run.mock.calls.length, 0);
});

test("unread control press and release never reach the card's press, select or rename actions", () => {
  const rendered = cardFor(["alpha", "beta"], "beta");

  const down = bubble(rendered, [UNREAD_ID, CARD_ID], "on_mouse_down", PRESS, "left");
  const up = bubble(rendered, [UNREAD_ID, CARD_ID], "on_mouse_up", DOUBLE_PRESS, "left");

  assert.equal(down.stopped, true);
  assert.equal(up.stopped, true);
  assert.equal(rendered.owner.pressedWorkspaceId, null);
  assert.equal(vi.mocked(rendered.owner.notify).mock.calls.length, 0);
  assert.equal(herdr.run.mock.calls.length, 0);
  assert.equal(vi.mocked(rendered.owner.toggleUnread).mock.calls.length, 0);
});

test("an expanded agent row keeps its domain ID and focuses only that agent", () => {
  const agent = agentIn(workspaces.beta);
  herdr.agents = [agent];
  const rendered = cardFor(["alpha", "beta"], "beta", { agents: true, expanded: true });
  const agentId = `${SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX}${agent.address}`;
  const moved = cardFor(["beta", "alpha"], "beta", { agents: true, expanded: true });
  assertRenderedWithin(rendered, agentId);
  assert.deepEqual(
    idsOf(moved.root).filter((id) =>
      id.startsWith(SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX),
    ),
    [agentId],
  );

  const cx = bubble(rendered, [agentId, CARD_ID], "on_click", {});
  assert.equal(cx.stopped, true);
  assert.deepEqual(herdr.run.mock.calls, [["agent.focus", { terminal: agent.address }]]);
  assert.equal(vi.mocked(rendered.owner.toggleAgents).mock.calls.length, 0);
  assert.equal(vi.mocked(rendered.owner.toggleUnread).mock.calls.length, 0);
});
