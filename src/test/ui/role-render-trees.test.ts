import { writeFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { hostState, nodeOf, resetHostState } from "@/test/support/header-test-host";
import {
  MOD__AGENT_LAUNCH_OPTIONS_ID,
  MOD__AGENT_SETTINGS_ID,
  MOD__BOTTOM_ATTENTION_ID,
  MOD__BOTTOM_FLOATING_WORKSPACE_ID,
  MOD__BOTTOM_KEEP_AWAKE_ID,
  MOD__BOTTOM_NAVIGATION_ID,
  MOD__BOTTOM_RESOURCE_MANAGER_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
  MOD__BOTTOM_WORKSPACE_CLEANUP_ID,
  MOD__CHANGES_ID,
  MOD__CONFIRM_ID,
  MOD__CONTEXT_MENU_ID,
  MOD__DIFF_ID,
  MOD__FILES_ID,
  MOD__FLOATING_WORKSPACE_ID,
  MOD__HANDOFF_ID,
  MOD__HEADER_ID,
  MOD__NEW_TAB_MENU_ID,
  MOD__PANE_HEADER_ID,
  MOD__RIGHT_SIDEBAR_AGENTS_ID,
  MOD__RIGHT_SIDEBAR_HEADER_ID,
  MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID,
  MOD__SIDEBAR_PROJECTS_ID,
  MOD__SPLIT_MENU_ID,
  MOD__STATUS_PORTS_ID,
  MOD__TASKS_ID,
  MOD__WELCOME_PAGE_ID,
  MOD__WORKSPACE_SETTINGS_ID,
  MOD__WORKTREE_ID,
} from "@/config/definitions/mod-ids";
import AgentLaunchOptions from "@/ui/overlays/agent-launch-options/native-agent-launch-options";
import RightSidebarPlaceholders from "@/ui/regions/right-sidebar/native-right-sidebar-placeholders";
import Spaces from "@/ui/regions/left-sidebar/native-sidebar-projects";
import PortsButton from "@/ui/regions/bottom-ports/native-bottom-ports";
import Confirm from "@/ui/overlays/dialogs/native-confirm";
import WelcomePage from "@/ui/pages/welcome/native-welcome-page";
import FloatingWorkspace from "@/ui/overlays/floating-workspace/native-floating-workspace";
import SplitMenu from "@/ui/overlays/split-menu/native-split-menu";
import Tasks from "@/ui/pages/tasks/native-tasks";
import Nav from "@/ui/pages/workspace-settings/native-workspace-settings";
import RightSidebarAgents from "@/ui/regions/right-sidebar/native-right-sidebar-agents";
import RightSidebarHeader from "@/ui/regions/right-sidebar/native-right-sidebar-header";
import Diff from "@/ui/pages/diff/native-diff";
import Worktree from "@/ui/overlays/worktree-dialog/native-worktree-dialog";
import Menu from "@/ui/overlays/context-menu/native-context-menu";
import NewTabMenu from "@/ui/overlays/new-tab-menu/native-new-tab-menu";
import HandoffDialog from "@/ui/overlays/agent-handoff/native-agent-handoff";
import Pane from "@/ui/regions/pane-header/native-pane-header";
import Navigation from "@/ui/regions/bottom-navigation/native-bottom-navigation";
import AgentsAndUpdatesButton from "@/ui/regions/bottom-attention/native-bottom-attention";
import KeepComputerAwakeButton from "@/ui/regions/bottom-keep-awake/native-bottom-keep-awake";
import ResourceManagerButton from "@/ui/regions/bottom-resource-manager/native-bottom-resource-manager";
import FloatingWorkspaceButton from "@/ui/regions/bottom-floating-workspace/native-bottom-floating-workspace";
import WorkspaceCleanupButton from "@/ui/regions/bottom-workspace-cleanup/native-bottom-workspace-cleanup";
import AgentManager from "@/ui/pages/agent-settings/native-agent-settings";
import Files from "@/ui/regions/right-sidebar/file-explorer/native-file-explorer";
import StatusBarButton from "@/ui/regions/bottom-status-bar/native-bottom-status-bar";
import Changes from "@/ui/regions/source-control/native-source-control";
import Tabs from "@/ui/regions/header/native-tab-bar";

vi.mock("@/test/stubs/gpui-kit.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).gpuiKit(),
  PathBuilder: { fill: () => recordedElement("path-builder") },
}));
vi.mock("@/test/stubs/gpui-base.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).gpuiBase(),
  HoverCard: { new: (id: string) => recordedElement("HoverCard").id(id) },
}));
vi.mock("@/test/stubs/herdr.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).herdr(),
  checking: () => true,
  exec: async () => ({ code: 0, stdout: "" }),
  nextCommand: () => new Promise<string>(() => {}),
  notify: () => "notification-test",
  focused: () => null,
  appHome: () => "/home/app",
  home: () => "/home/test",
  readTextFile: async () => null,
  writeTextFile: async () => null,
  watchFolder: async () => [],
  terminals: () => [],
  agents: () => [],
  updates: () => ({
    available: false,
    app: { ready: false, updating: false, version: null },
    core: { updating: false },
    agents: [],
  }),
  keys: () => [],
  knownAgents: () => [],
  machines: () => [],
  pickFolder: async () => null,
  select: () => null,
  Program: { name: "test" },
  version: () => "0.1.21",
}));

type RoleView = new () => {
  init?: (input: unknown, cx: unknown) => void;
  render: (cx: unknown) => unknown;
};

export type RoleFixture =
  | { props: Record<string, unknown>; host: Record<string, unknown>; minNodes: number }
  | { uncovered: string };

export const ROLE_FIXTURES: Record<string, RoleFixture> = {
  [MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID]: { props: {}, host: {}, minNodes: 5 },
  [MOD__STATUS_PORTS_ID]: { props: {}, host: {}, minNodes: 14 },
  [MOD__CONFIRM_ID]: { props: {}, host: {}, minNodes: 10 },
  [MOD__SPLIT_MENU_ID]: { props: {}, host: {}, minNodes: 56 },
  [MOD__TASKS_ID]: { props: {}, host: {}, minNodes: 34 },
  [MOD__WORKSPACE_SETTINGS_ID]: { props: {}, host: {}, minNodes: 19 },
  [MOD__RIGHT_SIDEBAR_HEADER_ID]: { props: {}, host: {}, minNodes: 13 },
  [MOD__DIFF_ID]: { props: {}, host: {}, minNodes: 1 },
  [MOD__HANDOFF_ID]: { props: {}, host: {}, minNodes: 50 },
  [MOD__PANE_HEADER_ID]: { props: {}, host: {}, minNodes: 1 },
  [MOD__BOTTOM_NAVIGATION_ID]: { props: {}, host: {}, minNodes: 55 },
  [MOD__BOTTOM_KEEP_AWAKE_ID]: { props: {}, host: {}, minNodes: 13 },
  [MOD__BOTTOM_RESOURCE_MANAGER_ID]: { props: {}, host: {}, minNodes: 17 },
  [MOD__BOTTOM_WORKSPACE_CLEANUP_ID]: { props: {}, host: {}, minNodes: 1 },
  [MOD__SIDEBAR_PROJECTS_ID]: { props: {}, host: {}, minNodes: 8 },
  [MOD__WELCOME_PAGE_ID]: { props: {}, host: {}, minNodes: 25 },
  [MOD__FLOATING_WORKSPACE_ID]: { props: {}, host: {}, minNodes: 1 },
  [MOD__RIGHT_SIDEBAR_AGENTS_ID]: { props: {}, host: {}, minNodes: 24 },
  [MOD__WORKTREE_ID]: { props: {}, host: {}, minNodes: 5 },
  [MOD__CONTEXT_MENU_ID]: { props: {}, host: {}, minNodes: 45 },
  [MOD__NEW_TAB_MENU_ID]: { props: {}, host: {}, minNodes: 10 },
  [MOD__BOTTOM_ATTENTION_ID]: { props: {}, host: {}, minNodes: 1 },
  [MOD__BOTTOM_FLOATING_WORKSPACE_ID]: { props: {}, host: {}, minNodes: 12 },
  [MOD__AGENT_SETTINGS_ID]: { props: {}, host: {}, minNodes: 12 },
  [MOD__FILES_ID]: { props: {}, host: {}, minNodes: 41 },
  [MOD__BOTTOM_STATUS_BAR_ID]: { props: {}, host: {}, minNodes: 20 },
  [MOD__CHANGES_ID]: { props: {}, host: {}, minNodes: 13 },
  [MOD__HEADER_ID]: { props: {}, host: {}, minNodes: 25 },
  [MOD__AGENT_LAUNCH_OPTIONS_ID]: { props: {}, host: {}, minNodes: 12 },
};

const VIEWS: Record<string, RoleView> = {
  [MOD__AGENT_LAUNCH_OPTIONS_ID]: AgentLaunchOptions,
  [MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID]: RightSidebarPlaceholders,
  [MOD__SIDEBAR_PROJECTS_ID]: Spaces,
  [MOD__STATUS_PORTS_ID]: PortsButton,
  [MOD__CONFIRM_ID]: Confirm,
  [MOD__WELCOME_PAGE_ID]: WelcomePage,
  [MOD__FLOATING_WORKSPACE_ID]: FloatingWorkspace,
  [MOD__SPLIT_MENU_ID]: SplitMenu,
  [MOD__TASKS_ID]: Tasks,
  [MOD__WORKSPACE_SETTINGS_ID]: Nav,
  [MOD__RIGHT_SIDEBAR_AGENTS_ID]: RightSidebarAgents,
  [MOD__RIGHT_SIDEBAR_HEADER_ID]: RightSidebarHeader,
  [MOD__DIFF_ID]: Diff,
  [MOD__WORKTREE_ID]: Worktree,
  [MOD__CONTEXT_MENU_ID]: Menu,
  [MOD__NEW_TAB_MENU_ID]: NewTabMenu,
  [MOD__HANDOFF_ID]: HandoffDialog,
  [MOD__PANE_HEADER_ID]: Pane,
  [MOD__BOTTOM_NAVIGATION_ID]: Navigation,
  [MOD__BOTTOM_ATTENTION_ID]: AgentsAndUpdatesButton,
  [MOD__BOTTOM_KEEP_AWAKE_ID]: KeepComputerAwakeButton,
  [MOD__BOTTOM_RESOURCE_MANAGER_ID]: ResourceManagerButton,
  [MOD__BOTTOM_FLOATING_WORKSPACE_ID]: FloatingWorkspaceButton,
  [MOD__BOTTOM_WORKSPACE_CLEANUP_ID]: WorkspaceCleanupButton,
  [MOD__AGENT_SETTINGS_ID]: AgentManager,
  [MOD__FILES_ID]: Files,
  [MOD__BOTTOM_STATUS_BAR_ID]: StatusBarButton,
  [MOD__CHANGES_ID]: Changes,
  [MOD__HEADER_ID]: Tabs,
};

const MISSING_ROLE = "Orca: missing or unknown View role";

const THEME_TOKENS = [
  "background",
  "canvas",
  "chrome",
  "surface",
  "popover",
  "raised",
  "hover",
  "selected",
  "border",
  "input",
  "foreground",
  "muted",
  "dim",
  "accent",
  "accent_foreground",
  "solid",
  "solid_foreground",
  "selection",
  "working",
  "blocked",
  "done",
  "idle",
  "unknown",
  "ring",
  ...Array.from({ length: 16 }, (_value, index) => `ansi${index}`),
];

const THEME = Object.fromEntries(
  THEME_TOKENS.map((token, index) => [token, `#${(index + 16).toString(16).padStart(6, "0")}`]),
);

function cx(): never {
  return {
    notify() {},
    stop_propagation() {},
    focus_handle: () => ({ focus() {}, is_focused: () => false, release: () => true }),
    timer: { every() {}, after() {} },
    spawn() {},
  } as never;
}

function countNodes(value: unknown): number {
  if (!value || typeof value !== "object") return 0;
  if (Array.isArray(value)) return value.reduce<number>((sum, item) => sum + countNodes(item), 0);
  const node = value as { n?: string; c?: [string, unknown[]][] };
  if (typeof node.n !== "string") return 0;
  let total = 1;
  for (const [, args] of node.c ?? []) total += countNodes(args);
  return total;
}

function applyHost(host: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(host))
    (hostState as unknown as Record<string, unknown>)[key] =
      typeof value === "function" ? value : () => value;
}

export function renderRoleTrees(): Record<string, unknown> {
  const trees: Record<string, unknown> = {};
  for (const [role, fixture] of Object.entries(ROLE_FIXTURES)) {
    if ("uncovered" in fixture) {
      trees[role] = { uncovered: fixture.uncovered };
      continue;
    }
    applyHost(fixture.host);
    const view = new VIEWS[role]();
    view.init?.({ role, ...fixture.props }, cx());
    const rendered = view.render(cx());
    const node = (rendered as { __node?: unknown }).__node;
    trees[role] = node ?? rendered;
  }
  return trees;
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.stubGlobal("window", {
    viewport_size: () => ({ width: 1280, height: 800 }),
    paint_path: () => recordedElement("tooltip-arrow"),
    appearance: () => "dark",
  });
  resetHostState();
  hostState.theme = () => THEME;
  setAgentConfigRuntime({ key: "render-trees", argv: [] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
  resetHostState();
});

test.each(Object.entries(ROLE_FIXTURES))("%s renders a recorded tree", (role, fixture) => {
  if ("uncovered" in fixture) {
    expect(fixture.uncovered.trim().length).toBeGreaterThan(0);
    return;
  }
  applyHost(fixture.host);
  const view = new VIEWS[role]();
  view.init?.({ role, ...fixture.props }, cx());
  const rendered = view.render(cx());
  expect(rendered).not.toBe(MISSING_ROLE);
  const node = nodeOf(rendered);
  expect(countNodes(node)).toBeGreaterThanOrEqual(fixture.minNodes);
});

test("renders every role tree into the output file", () => {
  const trees = renderRoleTrees();
  expect(Object.keys(trees)).toEqual(Object.keys(ROLE_FIXTURES));
  const out = process.env.ORCA_RENDER_TREES_OUT;
  if (out) writeFileSync(out, JSON.stringify(trees));
});
