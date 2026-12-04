import type { Flag, LayoutNode } from "../../services/desktop/layout-types.js";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__TERMINAL_PAGE_ID,
  LAYOUT__WELCOME_PAGE_ID,
} from "../../config/definitions/layout-ids.js";
import {
  TAB_BAR__SETTINGS_BUTTON_WIDTH_PX,
  TAB_BAR__SIDEBAR_MIN_OPEN_PX,
} from "../../config/ui-settings/header/tab-bar.js";
import { SIDEBAR__WIDTH_PX } from "../../config/ui-settings/agent-settings/sidebar.js";

export type SettingsSpace = { tabs?: unknown[] } | null | undefined;

export type SidebarPlan = { flag: Flag | null; show: boolean; resize: number | null };

export function settingsButtonLeft(
  viewportWidth: number | null | undefined,
  leftSidebarWidth: number,
  rightSidebarWidth: number,
  settingsButtonWidth = TAB_BAR__SETTINGS_BUTTON_WIDTH_PX,
): number | null {
  if (typeof viewportWidth !== "number" || !Number.isFinite(viewportWidth)) return null;
  const left = Math.max(0, leftSidebarWidth || 0);
  const right = Math.max(0, rightSidebarWidth || 0);
  const tabBarWidth = Math.max(0, viewportWidth - left - right);
  return Math.max(
    0,
    Math.min(
      Math.max(0, tabBarWidth - settingsButtonWidth),
      viewportWidth / 2 - left - settingsButtonWidth / 2,
    ),
  );
}

export function settingsReturnPage(
  previous: string | null | undefined,
  children: Pick<LayoutNode, "id">[] | undefined,
  activeSpace: SettingsSpace,
): string {
  const defaultReturnPage = activeSpace?.tabs?.length
    ? LAYOUT__TERMINAL_PAGE_ID
    : LAYOUT__WELCOME_PAGE_ID;
  if (
    !previous ||
    previous === LAYOUT__AGENT_SETTINGS_PAGE_ID ||
    previous === LAYOUT__TERMINAL_PAGE_ID ||
    previous === LAYOUT__WELCOME_PAGE_ID
  )
    return defaultReturnPage;
  return (children ?? []).some((child) => child.id === previous) ? previous : defaultReturnPage;
}

function collapsedPlan(prior: Flag): SidebarPlan {
  return { flag: null, show: true, resize: prior.hidden ? 0 : (prior.px ?? null) };
}

function openedPx(sidebar: LayoutNode | null | undefined, wide: number | undefined): number | null {
  if (!sidebar) return null;
  const current = sidebar.size?.px;
  return (current ?? 0) >= TAB_BAR__SIDEBAR_MIN_OPEN_PX ? (current ?? null) : (wide ?? null);
}

export function isCollapsed(sidebar: LayoutNode | null | undefined): boolean {
  const current = sidebar?.size?.px;
  return Boolean(sidebar && (sidebar.hidden || (current !== undefined && current <= 2)));
}

function resizeTo(
  sidebar: LayoutNode | null | undefined,
  flag: Flag,
  collapsed: boolean,
  narrow: number,
): number | null {
  return sidebar && (flag.px != null || collapsed) ? narrow : null;
}

function openedFlag(
  prior: Flag | null | undefined,
  sidebar: LayoutNode | null | undefined,
  collapsed: boolean,
  wide: number | undefined,
): Flag {
  if (prior && !(collapsed && prior.px == null && !prior.hidden)) return prior;
  return { px: openedPx(sidebar, wide), ...(collapsed ? { hidden: true } : {}) };
}

export type SidebarPlanInput = {
  open: boolean;
  prior?: Flag | null;
  sidebar?: LayoutNode | null;
  busy?: boolean;
  zoom?: number;
  wide?: number;
};

export function settingsSidebarPlan({
  open,
  prior,
  sidebar,
  busy,
  zoom = 1,
  wide,
}: SidebarPlanInput): SidebarPlan | null {
  if (busy) return null;
  if (!open) return prior == null ? null : collapsedPlan(prior);
  const narrow = Math.max(1, Math.round(SIDEBAR__WIDTH_PX * zoom));
  const collapsed = isCollapsed(sidebar);
  const flag = openedFlag(prior, sidebar, collapsed, wide);
  const resize = resizeTo(sidebar, flag, collapsed, narrow);
  if (flag === prior && !collapsed && (resize == null || sidebar?.size?.px === resize)) return null;
  return { flag, show: false, resize };
}

export function settingsHoldPx({
  full,
  sidebar,
  rightSidebarWidth = 0,
}: {
  full: number;
  sidebar: number;
  rightSidebarWidth?: number;
}): number | null {
  if (!(full > 0)) return null;
  return Math.max(1, Math.round(full - sidebar - rightSidebarWidth));
}
