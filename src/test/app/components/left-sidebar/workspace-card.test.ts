import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "@/test/stubs/gpui-kit";
import type { AgentInfo } from "@/test/stubs/herdr";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import { nodes, type Rec } from "@/test/support/recording";
import { stopsInit } from "@/app/components/left-sidebar/focus";
import WorkspaceCard from "@/app/components/left-sidebar/WorkspaceCard.herdr";
import Spaces from "@/app/components/left-sidebar/SidebarProjects.herdr";
import type {
  SidebarCardOwner,
  SidebarTheme,
} from "@/app/components/left-sidebar/sidebar-projects-types";
import { where, type PlanRow, type Workspace } from "@/app/services/worktrees/worktree-plan";
import { workspacePathLabel } from "@/app/components/left-sidebar/workspace-card";
import type { Review } from "@/app/services/workspace/git-identity";
import {
  SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_REVIEW_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_OPEN_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_PORTS_ID_PREFIX,
} from "@/settings/definitions/ui-ids/sidebar-projects-ids";

import type { Port } from "@/app/services/workspace/ports";
import { PROJECTS__CATALOG_SHARED_KEY } from "@/settings/system-settings/projects-policy";
import { PORTS__SCAN_SHARED_KEY } from "@/settings/system-settings/ports";

const herdr = vi.hoisted(() => ({
  agents: [] as AgentInfo[],
  ports: [] as Port[],
  openUrl: vi.fn(),
  spaces: [] as Workspace[],
  run: vi.fn((..._args: unknown[]) => null),
}));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => {
  const host = await importOriginal<typeof import("@/test/stubs/herdr")>();
  return {
    ...host,
    agents: () => herdr.agents,
    spaces: () => herdr.spaces,
    run: (...args: unknown[]) => herdr.run(...args),
    shared: (key: string) =>
      key === PORTS__SCAN_SHARED_KEY ? { ports: herdr.ports } : host.shared(key),
    window: () => ({ platform: "macos" }),
  };
});

type Button = "left" | "right";
type Handler = (event: unknown, cx: Context) => unknown;
type Rendered = {
  root: Rec;
  runtime: AgentConfigRuntime;
  owner: SidebarCardOwner;
  position: number;
};
type FakeCx = {
  stopped: boolean;
  stop_propagation(): void;
  notify(): void;
  open_url(url: string): void;
};

const THEME: SidebarTheme = {
  accent: "#010101",
  ansi2: "#030303",
  ansi3: "#f0c674",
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

function idsOf(root: Rec): string[] {
  return nodes(root).flatMap((node) =>
    node.c.flatMap(([call, args]) =>
      call === "id" && typeof args[0] === "string" ? [args[0]] : [],
    ),
  );
}

function indicatorEdge(root: Rec): "top" | "bottom" | undefined {
  const edgeCall = (edge: "top" | "bottom") =>
    nodes(root).some((node) => node.c.some(([call, args]) => call === edge && args[0] === -6));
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
    openPR: vi.fn(),
    reviewOf: () => null,
  };
}

const REVIEW: Review = { number: 79, title: null, state: "open", checksStatus: "success" };
const REVIEW_WITH_TITLE: Review = { ...REVIEW, title: "Develop" };
const BRANCH = "feat/singapore-job-finance-very-long-branch-name";
const GIT = { repo: "owner/repo", name: "repo", branch: BRANCH, linked: false };

function cardFor(
  order: string[],
  key: string,
  options: {
    agents?: boolean;
    expanded?: boolean;
    dragging?: { pressed: string; over: string };
    git?: boolean;
    named?: boolean;
    review?: Review | null;
  } = {},
): Rendered {
  const w =
    options.named === undefined ? workspaces[key] : { ...workspaces[key], named: options.named };
  const owner = ownerFor(order);
  owner.reviewOf = () => options.review ?? null;
  if (options.expanded) owner.expandedAgents.add(w.id);
  if (options.dragging) {
    owner.pressedWorkspaceId = workspaces[options.dragging.pressed]?.id ?? null;
    owner.dropTargetWorkspaceId = workspaces[options.dragging.over]?.id ?? null;
  }
  const row: PlanRow & { pos: number } = {
    w,
    g: options.git ? GIT : null,
    pos: order.indexOf(key),
  };
  const mine = options.agents ? [agentIn(w)] : [];
  const runtime = setAgentConfigRuntime({ key: "workspace-card", argv: [] });
  const element = WorkspaceCard({ owner, row, ps: [], mine });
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
    `${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX}${w.id}`,
  ];
}

function fakeCx(): FakeCx {
  const cx: FakeCx = {
    stopped: false,
    stop_propagation: () => {
      cx.stopped = true;
    },
    notify: () => undefined,
    open_url: herdr.openUrl,
  };
  return cx;
}

function handlerFor(
  rendered: Rendered,
  id: string,
  key: string,
  button?: Button,
): Handler | undefined {
  const node = nodes(rendered.root).find((n) =>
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
    nodes(rendered.root).some((node) =>
      node.c.some(([call, args]) => call === "id" && args[0] === childId),
    ),
    `${childId} is rendered inside the card`,
  );
}

beforeEach(() => {
  herdr.agents = [];
  herdr.ports = [];
  herdr.spaces = [];
  herdr.openUrl.mockClear();
  herdr.run.mockClear();
});

afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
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

function childTextNode(root: Rec, text: string): Rec | undefined {
  return nodes(root).find((node) =>
    node.c.some(([call, args]) => call === "child" && (args as unknown[])[0] === text),
  );
}

function parentOf(root: Rec, target: Rec): Rec | undefined {
  return nodes(root).find((node) =>
    node.c.some(([, args]) => {
      const values = Array.isArray(args) ? args : [args];
      return values.some((arg) => arg === target || (Array.isArray(arg) && arg.includes(target)));
    }),
  );
}

function textIn(root: Rec): string[] {
  return nodes(root).flatMap((node) =>
    node.c.flatMap(([method, args]) =>
      method === "child" ? args.filter((arg): arg is string => typeof arg === "string") : [],
    ),
  );
}

test("the worktree title stays clear of PR state", () => {
  const rendered = cardFor(["alpha", "beta"], "beta", {
    git: true,
    named: false,
    review: REVIEW_WITH_TITLE,
  });
  const titleNode = nodes(rendered.root).find((node) =>
    node.c.some(([call, args]) => call === "line_height" && args[0] === "20px"),
  );
  assert.ok(titleNode, "the workspace title has a dedicated row");
  assert.ok(textIn(titleNode).includes(BRANCH), "the title row shows the branch name");
  assert.equal(textIn(titleNode).includes("Develop"), false, "PR title isn't the branch label");
  const title = childTextNode(rendered.root, BRANCH);
  assert.ok(title, "the row renders the branch name");
  const row = parentOf(rendered.root, title);
  assert.ok(row, "the branch name is in the worktree title row");
  assert.equal(childTextNode(row, "Develop"), undefined, "PR title isn't the branch label");
  for (const label of ["PR #79", "Open", "Checks passing"])
    assert.equal(textIn(row).includes(label), false, `${label} stays in the details panel`);
});

test("the branch name is sized by the sidebar, not capped at a fixed width", () => {
  const rendered = cardFor(["alpha", "beta"], "beta", { git: true, named: false, review: REVIEW });
  const title = childTextNode(rendered.root, BRANCH);
  assert.ok(title, "the row renders the branch name");

  assert.equal(
    title.c.some(([call]) => call === "max_w"),
    false,
    "no fixed maximum leaves room for a wider sidebar",
  );
  assert.equal(
    title.c.some(([call]) => call === "flex_shrink_1"),
    true,
    "the name shrinks into an ellipsis when the sidebar is narrow",
  );
});

test("the whole workspace row previews its review and own live port without changing selection", () => {
  const port: Port = {
    id: "localhost:53016:12",
    port: 53016,
    bindHost: "*",
    connectHost: "localhost",
    pid: 12,
    processName: "claude",
    kind: "workspace",
    protocol: "http",
    owner: { spaceId: "ws-beta", displayName: "beta" },
  };
  herdr.ports = [
    port,
    { ...port, id: "other-port", port: 9000, owner: { spaceId: "ws-alpha", displayName: "alpha" } },
  ];
  const rendered = cardFor(["alpha", "beta"], "beta", { git: true, review: REVIEW });
  const contentId = `${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX}ws-beta`;
  const reviewId = `${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_REVIEW_ID_PREFIX}ws-beta`;
  const portId = `${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_OPEN_ID_PREFIX}ws-beta-${encodeURIComponent(port.id)}`;
  const card = nodes(rendered.root).find(
    (node) =>
      node.c.some(([method]) => method === "trigger") &&
      node.c.some(([method]) => method === "content"),
  );
  assert.ok(card?.c.some(([method, args]) => method === "anchor" && args[0] === "left_center"));
  for (const id of [contentId, reviewId, portId]) assertRenderedWithin(rendered, id);
  const text = textIn(rendered.root);
  for (const label of [
    BRANCH,
    "/repos/beta",
    "REVIEWS · 1",
    "PR #79",
    "Open",
    "Checks passing",
    "LIVE PORTS (1)",
    "53016",
    "claude",
  ])
    assert.ok(text.includes(label), label);
  assert.ok(!text.includes("9000"));
  assert.equal(bubble(rendered, [reviewId, contentId, CARD_ID], "on_click", PRESS).stopped, true);
  assert.deepEqual(vi.mocked(rendered.owner.openPR).mock.calls, [[REVIEW, GIT]]);
  assert.equal(bubble(rendered, [portId, contentId, CARD_ID], "on_click", PRESS).stopped, true);
  assert.deepEqual(herdr.openUrl.mock.calls, [["http://localhost:53016"]]);
  assert.deepEqual(herdr.run.mock.calls, []);
});

test("the sidebar renders cached pending PR checks with the host's ANSI yellow", () => {
  const space = workspaces.beta;
  const folder = space.folder;
  assert.ok(folder);
  const gitDir = `${folder}/.git`;
  const repo = JSON.stringify([null, gitDir]);
  herdr.spaces = [space];
  vi.stubGlobal("__herdrTheme", () => THEME);
  vi.stubGlobal("__herdrShared", (key: string) =>
    key === PROJECTS__CATALOG_SHARED_KEY ? [{ folder, machine: null }] : null,
  );
  const cache = new Map([
    ["git.cache.v2", JSON.stringify({ [where(space)]: { ...GIT, repo, top: folder } })],
    [
      "pr.cache.v2",
      JSON.stringify({
        [`${gitDir}::${BRANCH}`]: { data: { ...REVIEW, checksStatus: "pending" } },
      }),
    ],
  ]);
  vi.stubGlobal("localStorage", { getItem: (key: string) => cache.get(key) ?? null });
  setAgentConfigRuntime({ key: "workspace-card", argv: [] });
  const sidebar = new Spaces();
  const cx = { focus_handle: () => ({}) } as unknown as Context;
  stopsInit(sidebar, cx, "entry");
  sidebar.retainedRows = new Map();
  sidebar.restoreWorkspaceState();
  const root = (sidebar.render(cx) as unknown as { __node: Rec }).__node;
  const checksIcon = nodes(root).find((node) =>
    node.c.some(([call, args]) => call === "accessibility_label" && args[0] === "Checks pending"),
  );
  assert.ok(checksIcon);
  assert.deepEqual(
    checksIcon.c.find(([call]) => call === "text_color"),
    ["text_color", [THEME.ansi3]],
  );
});

test("grouped secondary workspace ports invalidate the retained row", () => {
  const sidebar = Object.assign(new Spaces(), {
    foldedRepos: new Set(),
    expandedDiscovered: new Set(),
    expandedAgents: new Set(),
    unread: new Set(),
    hoveredTipId: null,
    hoveredRepo: null,
    menuKey: null,
    statusIndicatorColumnHot: null,
    pressedWorkspaceId: null,
    dropTargetWorkspaceId: null,
    rowIndex: new Map(),
    fs: { keyboard: false },
  });
  const row = {
    w: workspaces.alpha,
    also: [{ w: workspaces.beta }],
    pos: 0,
    count: 2,
  };
  const data = {
    r: row,
    t: THEME,
    ps: [],
    mine: [],
    groupBy: undefined,
    sortBy: undefined,
    signature: "",
  };
  const before = sidebar.rowSignature(data, null, false);
  herdr.ports = [
    {
      id: "secondary-port",
      port: 9000,
      bindHost: "127.0.0.1",
      connectHost: "localhost",
      pid: 1,
      processName: "server",
      kind: "workspace",
      protocol: "http",
      owner: { spaceId: workspaces.beta.id, displayName: workspaces.beta.name },
    },
  ];
  assert.notEqual(sidebar.rowSignature(data, null, false), before);
});

test.each([
  ["/home/test/projects/app", "/home/test", "~/projects/app"],
  ["/home/test", "/home/test", "~"],
  ["/home/test/", "/home/test/", "~"],
  ["/home/test2/projects", "/home/test", "/home/test2/projects"],
  ["/volumes/work/app", "/home/test", "/volumes/work/app"],
  [null, "/home/test", null],
])("workspace path %s under home %s is shown as %s", (folder, home, expected) => {
  assert.equal(workspacePathLabel(folder, home), expected);
});

test("workspace live ports are labeled status inside the workspace button", () => {
  herdr.ports = [
    {
      id: "workspace-port",
      port: 9000,
      bindHost: "127.0.0.1",
      connectHost: "localhost",
      pid: 1,
      processName: "server",
      kind: "workspace",
      protocol: "http",
      owner: { spaceId: workspaces.beta.id, displayName: workspaces.beta.name },
    },
  ];
  const rendered = cardFor(["alpha", "beta"], "beta");
  const status = nodes(rendered.root).find((node) =>
    node.c.some(
      ([method, args]) =>
        method === "id" && args[0] === `${SIDEBAR_PROJECTS__WORKSPACE_PORTS_ID_PREFIX}ws-beta`,
    ),
  );
  assert.ok(status);
  assert.ok(status.c.some(([method, args]) => method === "role" && args[0] === "image"));
  assert.ok(
    status.c.some(
      ([method, args]) => method === "accessibility_label" && args[0] === "1 live port",
    ),
  );
});
