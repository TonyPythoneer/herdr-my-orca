import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { AgentInfo } from "herdr";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../support/agent-config-runtime.js";
import { recordedElement } from "../../stubs/gpui-recording.js";
import { workspaceCard } from "../../../src/components/left-sidebar/workspace-card.js";
import type {
  SidebarCardOwner,
  SidebarTheme,
} from "../../../src/components/left-sidebar/sidebar-projects-types.js";
import type { PlanRow, Workspace } from "../../../src/services/worktrees/worktree-plan.js";
import {
  SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX,
} from "../../../src/config/definitions/ui-ids/sidebar-projects-ids.js";

vi.mock("herdr", () => ({
  agents: () => [],
  spaces: () => [],
  run: () => null,
  shared: () => null,
}));

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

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
    laneHot: null,
    unread: new Set(),
    pressed: null,
    over: null,
    rowIndex: new Map(order.map((id, index) => [workspaces[id]?.id ?? id, index])),
    hot: null,
    toggleAgents: () => undefined,
    toggleUnread: () => undefined,
    notify: () => undefined,
    menu: () => undefined,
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
  options: { agents?: boolean; dragging?: { pressed: string; over: string } } = {},
): { root: Rec; position: number } {
  const w = workspaces[key];
  const owner = ownerFor(order);
  if (options.dragging) {
    owner.pressed = workspaces[options.dragging.pressed]?.id ?? null;
    owner.over = workspaces[options.dragging.over]?.id ?? null;
  }
  const row: PlanRow & { pos: number } = { w, g: null, pos: order.indexOf(key) };
  const mine = options.agents ? [agentIn(w)] : [];
  const element = workspaceCard(owner, row, THEME, [], mine);
  return { root: (element as unknown as { __node: Rec }).__node, position: row.pos };
}

function expectedIds(w: Workspace, agents: boolean): string[] {
  return [
    `${SIDEBAR_PROJECTS__SPACE_ID_PREFIX}${w.id}`,
    `${SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX}${w.id}`,
    ...(agents ? [`${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}${w.id}`] : []),
  ];
}

beforeEach(() => {
  setAgentConfigRuntime({ key: "workspace-card", argv: [] });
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
