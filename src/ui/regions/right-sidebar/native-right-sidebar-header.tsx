import { readTheme, type ThemeColors } from "@/ui/runtime/theme-color";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__RIGHT_SIDEBAR_HEADER,
} from "@/config/definitions/product-assets";
import { isGitWorkTree } from "@/apis/system/git/repository-check";
import { RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS } from "@/config/definitions/right-sidebar-header-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { RIGHT_SIDEBAR__VIEW_SWITCHER_ID } from "@/config/definitions/ui-ids/right-sidebar-ids";
import { RIGHT_SIDEBAR_HEADER__PANEL_TOGGLE_BUTTON_ID_PREFIX } from "@/config/definitions/ui-ids/right-sidebar-header-ids";
import { LAYOUT__RIGHT_SIDEBAR_CONTENT_ID } from "@/config/definitions/layout-ids";
import { type AsyncContext, type Color, type NativeElement } from "gpui-kit";
import { layout, panes, spaces, focused, type SpaceInfo } from "herdr";
import { run, nextCommand } from "@/apis/native/herdr/core-routing";
import {
  visibleTools,
  defaultVisibleTool,
} from "@/ui/regions/right-sidebar/right-sidebar-tool-gating";
import {
  layoutChildForView,
  viewCommands,
  viewForLayoutChild,
} from "@/ui/regions/right-sidebar/right-sidebar-tool-views";
import { RIGHT_SIDEBAR_HEADER__GIT_REPOSITORY_CHECK_TTL_MS } from "@/config/system-settings/right-sidebar-header-policy";
import {
  RIGHT_SIDEBAR_HEADER__ACTIVE_TINT_OPACITY,
  RIGHT_SIDEBAR_HEADER__HOVER_TINT_OPACITY,
} from "@/config/ui-settings/right-sidebar-header-layout";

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
  const isExpired = Date.now() - gitCache.at > RIGHT_SIDEBAR_HEADER__GIT_REPOSITORY_CHECK_TTL_MS;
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
    const ok = await isGitWorkTree({ cwd, on });
    if (gitCache.cwd !== cwd || gitCache.on !== on) return;
    gitCache.pending = false;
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

function selectDefaultTool(cx: AsyncContext, tools: Tool[], active: string): void {
  const target = defaultVisibleTool(tools, active);
  const child = target ? layoutChildForView(target) : null;
  if (target && child && target !== active) {
    cx.spawn(() => {
      run(HERDR__COMMAND_ID.layoutSelect, {
        stack: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
        child,
      });
    });
  }
}

function sidebarViewTrigger(
  t: ThemeColors,
  { id, icon, title }: Tool,
  isActive: boolean,
  { heightPx = 24, iconSizePx = 16 }: { heightPx?: number; iconSizePx?: number } = {},
): NativeElement {
  return (
    <Button
      id={`${RIGHT_SIDEBAR_HEADER__PANEL_TOGGLE_BUTTON_ID_PREFIX}${id}`}
      selected={isActive}
      h={heightPx}
      flex_1
      min_w={0}
      flex
      items_center
      justify_center
      relative
      rounded={6}
      text_color={(isActive ? t.foreground : INACTIVE_ICON) as Color}
      bg={isActive ? tint(t.foreground, RIGHT_SIDEBAR_HEADER__ACTIVE_TINT_OPACITY) : undefined}
      hover={
        isActive
          ? undefined
          : (style) =>
              style
                .bg(tint(t.foreground, RIGHT_SIDEBAR_HEADER__HOVER_TINT_OPACITY))
                .text_color(t.muted as Color)
      }
      role="button"
      accessibility_label={title}
      tooltip={title}
      on_mouse_down={["left", (_event, eventCx) => eventCx.stop_propagation()]}
      on_click={() => {
        const child = layoutChildForView(id);
        if (child)
          run(HERDR__COMMAND_ID.layoutSelect, { stack: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID, child });
      }}
    >
      <svg
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__RIGHT_SIDEBAR_HEADER}${icon}.svg`)}
        size={iconSizePx}
      />
    </Button>
  );
}

function sidebarViewSwitcher(t: ThemeColors, tools: Tool[], active: string): NativeElement {
  return (
    <div
      id={RIGHT_SIDEBAR__VIEW_SWITCHER_ID}
      flex_1
      min_w={0}
      flex
      items_center
      gap={1}
      p={1}
      rounded={8}
      bg={tint(t.foreground, 0.05)}
    >
      {tools.map((tool) => sidebarViewTrigger(t, tool, active === tool.id))}
    </div>
  );
}

export default class RightSidebarHeader {
  closed = false;

  init(_props: unknown, cx: AsyncContext): void {
    this.closed = false;
    cx.spawn(async (spawnCx) => {
      while (!this.closed) {
        const command = await nextCommand();
        if (this.closed) return;
        if (!command) continue;
        const commands = viewCommands(command);
        if (commands) for (const { name, args } of commands) run(name, args);
        spawnCx.notify();
      }
    });
  }

  close(): void {
    this.closed = true;
  }

  render(cx: AsyncContext): NativeElement {
    const t = readTheme();
    const stack = findNode(layout() as LayoutNode, LAYOUT__RIGHT_SIDEBAR_CONTENT_ID);
    const active = viewForLayoutChild(stack?.active) ?? "files";
    const currentLocation = location();
    refreshRepoState(cx, currentLocation);
    const isFolder = gitCache.resolved && !gitCache.ok;
    const onSshHost = Boolean(currentLocation.on || activeSpace()?.machine);
    const tools = visibleTools(ITEMS, { isFolder, onSshHost });
    selectDefaultTool(cx, tools, active);
    return (
      <h_flex w_full h_full items_center pl={8} pr={4}>
        {sidebarViewSwitcher(t, tools, active)}
      </h_flex>
    );
  }
}

function sharedAsset(path: string): string {
  return (
    RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
