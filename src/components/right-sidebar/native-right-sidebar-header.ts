import { RIGHT_SIDEBAR__VIEW_SWITCHER_ID } from "../../config/definitions/ui-ids/right-sidebar-ids.js";
import { RIGHT_SIDEBAR_HEADER__PANEL_TOGGLE_BUTTON_ID_PREFIX } from "../../config/definitions/ui-ids/right-sidebar-header-ids.js";
import { LAYOUT__RIGHT_SIDEBAR_BODY_ID } from "../../config/definitions/layout-ids.js";
import { View, div, svg, type AsyncContext, type Color, type NativeElement } from "gpui-kit";
import { Button, h_flex } from "gpui-base";
import {
  theme,
  run,
  layout,
  panes,
  spaces,
  focused,
  exec,
  nextCommand,
  type SpaceInfo,
} from "herdr";
import { visibleTools, fallbackChild } from "../../composables/right-sidebar/panel-gating.js";
import { viewCommands } from "../../composables/right-sidebar/panel-views.js";
import { RIGHT_SIDEBAR_HEADER__PROBE_TTL_MS } from "../../config/system-settings/right-sidebar-header-policy.js";
import {
  RIGHT_SIDEBAR_HEADER__ACTIVE_TINT_OPACITY,
  RIGHT_SIDEBAR_HEADER__HOVER_TINT_OPACITY,
} from "../../config/ui-settings/right-sidebar-header-layout.js";

type LayoutNode = { id?: string; active?: string; children?: LayoutNode[] };
type Focus = ReturnType<typeof focused>;
type Tool = { id: string; icon: string; title: string; gating?: string };
type GitCache = {
  cwd: string | null;
  on: string | null;
  at: number;
  ok: boolean;
  resolved: boolean;
  pending: boolean;
};
type Location = { cwd: string | null | undefined; on: string | null };

function findNode(node: LayoutNode | null | undefined, id: string): LayoutNode | null {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const hit = findNode(child, id);
    if (hit) return hit;
  }
  return null;
}

const INACTIVE_ICON = "#acacac99";

function tint(hex: string, alpha: number): Color {
  const alphaHex = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${alphaHex}` : hex) as Color;
}

const READ = [
  "--no-optional-locks",
  "-c",
  "core.fsmonitor=false",
  "-c",
  "diff.autoRefreshIndex=false",
];

const activeSpace = (): SpaceInfo | undefined => (spaces() ?? []).find((space) => space.active);
const isInside = (path: string, folder: string): boolean =>
  path === folder || path.startsWith(`${folder}/`);

function hostOf(focus: Focus, space: SpaceInfo | undefined): string | null {
  if (focus?.pane === null)
    return focus.terminal?.includes("/") ? focus.terminal.split("/")[0] : null;
  return space?.machine ?? null;
}

function scopeToProject(
  live: string | null | undefined,
  project: string | null | undefined,
): string | null | undefined {
  if (live && project && !isInside(live, project)) return project;
  return live || project;
}

function location(): Location {
  const space = activeSpace();
  const focus = focused();
  const pane = focus?.pane ? (panes() ?? []).find((item) => item.pane === focus.pane) : null;
  const live = pane?.cwd || focus?.cwd;
  return { cwd: scopeToProject(live, space?.folder || live), on: hostOf(focus, space) };
}

const emptyGitCache = (resolved: boolean): GitCache => ({
  cwd: null,
  on: null,
  at: 0,
  ok: false,
  resolved,
  pending: false,
});
let gitCache = emptyGitCache(false);

function refreshRepoState(cx: AsyncContext, { cwd, on }: Location): void {
  if (!cwd) {
    gitCache = emptyGitCache(true);
    return;
  }
  const isSameTarget = gitCache.cwd === cwd && gitCache.on === on;
  const isExpired = Date.now() - gitCache.at > RIGHT_SIDEBAR_HEADER__PROBE_TTL_MS;
  if (isSameTarget && !(isExpired && !gitCache.pending)) return;
  gitCache = {
    cwd,
    on,
    at: Date.now(),
    ok: isSameTarget && gitCache.ok,
    resolved: isSameTarget && gitCache.resolved,
    pending: true,
  };
  cx.spawn(async (spawnCx) => {
    const result = await exec("git", [...READ, "rev-parse", "--show-toplevel"], { cwd, on }).catch(
      () => null,
    );
    if (gitCache.cwd !== cwd || gitCache.on !== on) return;
    gitCache.pending = false;
    const ok = result?.code === 0;
    const changed = !gitCache.resolved || gitCache.ok !== ok;
    gitCache.ok = ok;
    gitCache.resolved = true;
    if (changed) spawnCx.notify();
  });
}

const ITEMS: Tool[] = [
  { id: "files", icon: "files", title: "Explorer" },
  { id: "agents", icon: "agent-session-history", title: "Agents" },
  { id: "workspaces", icon: "workflow", title: "Attached worktrees", gating: "folderOnly" },
  { id: "pr-checks-tab", icon: "list-checks", title: "PR Checks", gating: "folderOnly" },
  { id: "changes", icon: "git-branch", title: "Source Control", gating: "gitOnly" },
  { id: "checks", icon: "list-checks", title: "Checks", gating: "gitOnly" },
  { id: "ports", icon: "plug", title: "Ports", gating: "sshOnly" },
];

function selectFallback(cx: AsyncContext, tools: Tool[], active: string): void {
  const fallback = fallbackChild(tools, active);
  if (fallback && fallback !== active) {
    cx.spawn(() => {
      run("layout.select", { stack: LAYOUT__RIGHT_SIDEBAR_BODY_ID, child: fallback });
    });
  }
}

function sidebarViewTrigger(
  t: Record<string, string>,
  { id, icon, title }: Tool,
  isActive: boolean,
): NativeElement {
  return Button.new(`${RIGHT_SIDEBAR_HEADER__PANEL_TOGGLE_BUTTON_ID_PREFIX}${id}`)
    .selected(isActive)
    .h(24)
    .flex_1()
    .min_w(0)
    .flex()
    .items_center()
    .justify_center()
    .relative()
    .rounded(6)
    .text_color((isActive ? t.foreground : INACTIVE_ICON) as Color)
    .when(isActive, (element) =>
      element.bg(tint(t.foreground, RIGHT_SIDEBAR_HEADER__ACTIVE_TINT_OPACITY)),
    )
    .when(!isActive, (element) =>
      element.hover((style) =>
        style
          .bg(tint(t.foreground, RIGHT_SIDEBAR_HEADER__HOVER_TINT_OPACITY))
          .text_color(t.muted as Color),
      ),
    )
    .role("button")
    .accessibility_label(title)
    .tooltip(title)
    .on_mouse_down("left", (_event, eventCx) => eventCx.stop_propagation())
    .on_click(() => run("layout.select", { stack: LAYOUT__RIGHT_SIDEBAR_BODY_ID, child: id }))
    .child(svg(sharedAsset(`mods/orca-right-sidebar-header/${icon}.svg`)).size(16));
}

function sidebarViewSwitcher(
  t: Record<string, string>,
  tools: Tool[],
  active: string,
): NativeElement {
  return div()
    .id(RIGHT_SIDEBAR__VIEW_SWITCHER_ID)
    .flex_1()
    .min_w(0)
    .flex()
    .items_center()
    .gap(1)
    .p(1)
    .rounded(8)
    .bg(tint(t.foreground, 0.05))
    .children(tools.map((tool) => sidebarViewTrigger(t, tool, active === tool.id)));
}

export default class PanelHead extends View {
  init(_props: unknown, cx: AsyncContext): void {
    cx.spawn(async (spawnCx) => {
      for (;;) {
        const command = await nextCommand();
        if (!command) continue;
        const commands = viewCommands(command);
        if (commands) for (const { name, args } of commands) run(name, args);
        spawnCx.notify();
      }
    });
  }

  render(cx: AsyncContext): NativeElement {
    const t = theme();
    const stack = findNode(layout() as LayoutNode, LAYOUT__RIGHT_SIDEBAR_BODY_ID);
    const active = stack?.active ?? "files";
    const currentLocation = location();
    refreshRepoState(cx, currentLocation);
    const isFolder = gitCache.resolved && !gitCache.ok;
    const onSshHost = Boolean(currentLocation.on || activeSpace()?.machine);
    const tools = visibleTools(ITEMS, { isFolder, onSshHost });
    selectFallback(cx, tools, active);
    return h_flex()
      .w_full()
      .h_full()
      .items_center()
      .pl(8)
      .pr(4)
      .child(sidebarViewSwitcher(t, tools, active));
  }
}

const SHARED_ASSET_PATHS: Record<string, string> = Object.freeze({
  "mods/orca-right-sidebar-header/files.svg":
    "mods/orca-assets/files--orca-right-sidebar-header.svg",
  "mods/orca-right-sidebar-header/git-branch.svg":
    "mods/orca-assets/git-branch--orca-right-sidebar-header.svg",
  "mods/orca-right-sidebar-header/list-checks.svg":
    "mods/orca-assets/list-checks--orca-right-sidebar-header.svg",
  "mods/orca-right-sidebar-header/panel-right-close.svg":
    "mods/orca-assets/panel-right-close--orca-right-sidebar-header.svg",
  "mods/orca-right-sidebar-header/plug.svg": "mods/orca-assets/plug--orca-right-sidebar-header.svg",
  "mods/orca-right-sidebar-header/workflow.svg":
    "mods/orca-assets/workflow--orca-right-sidebar-header.svg",
});

function sharedAsset(path: string): string {
  return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}
