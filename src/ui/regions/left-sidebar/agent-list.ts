import { viewportHeight, scrolls } from "../../components/list-viewport.js";

import * as SidebarUI from "../../../config/ui-settings/agent-settings/sidebar.js";

export type AgentListRow = {
  key: string;
  name?: string;
  installed?: boolean;
  enabled?: boolean;
  icon?: string;
  tint?: boolean;
  homepage?: string;
};

export type AgentListGeometry = {
  logoButtonLeft: number;
  logoButtonTop: number;
  indicatorLeft: number;
  indicatorTop: number;
  indicatorHeight: number;
};

export type AgentListViewport = { height: number; scroll: boolean };

export type AgentListControl = { kind: "switch"; checked: boolean } | { kind: "install" };

export function agentListGeometry(selected = false, hovered = false): AgentListGeometry {
  const idleHeight = hovered
    ? SidebarUI.SELECTION_INDICATOR__HOVER_HEIGHT_PX
    : SidebarUI.SELECTION_INDICATOR__IDLE_HEIGHT_PX;
  const height = selected ? SidebarUI.SELECTION_INDICATOR__SELECTED_HEIGHT_PX : idleHeight;
  return {
    logoButtonLeft:
      (SidebarUI.SIDEBAR__WIDTH_PX - SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX) / 2,
    logoButtonTop: (SidebarUI.ROW__HEIGHT_PX - SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX) / 2,
    indicatorLeft: 0,
    indicatorTop: (SidebarUI.ROW__HEIGHT_PX - height) / 2,
    indicatorHeight: height,
  };
}

export function agentListViewport(count: number): AgentListViewport {
  return { height: viewportHeight(count, SidebarUI.ROW__HEIGHT_PX), scroll: scrolls(count) };
}

export function agentListRows<T extends { installed?: boolean }>(rows: T[]): T[] {
  return [...rows.filter((row) => row.installed), ...rows.filter((row) => !row.installed)];
}

export function agentListControl(row: {
  installed?: boolean;
  enabled?: boolean;
}): AgentListControl {
  return row.installed ? { kind: "switch", checked: Boolean(row.enabled) } : { kind: "install" };
}
