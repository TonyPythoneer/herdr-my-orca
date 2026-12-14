import { layout, settings } from "herdr";
import { settingsAnchorState, type SettingsAnchor } from "@/app/stores/workspace/header-state";
import { AGENT_SETTINGS__NARROW_WIDTH_PX } from "@/settings/ui-settings/agent-settings/agent-settings-page-layout";
import type {
  AgentSettingRow,
  AgentSettingsViewOwner,
  UnofficialAgentRow,
} from "@/app/pages/agent-settings/agent-settings-types";

export type SettingsViewport = {
  anchor: SettingsAnchor | null;
  zoom: number;
  currentLeft: number;
  pad: number;
  pageWidth: number;
};

type SidebarNodeData = {
  id?: string;
  hidden?: boolean;
  size?: { px?: number };
  children?: SidebarNodeData[];
};

function isSidebarNode(value: unknown): value is SidebarNodeData {
  return Boolean(
    value && typeof value === "object" && !("id" in value && typeof value.id !== "string"),
  );
}

function sidebarNode(value: unknown): SidebarNodeData | null {
  if (!isSidebarNode(value)) return null;
  const node = value;
  if (node.id === "left-sidebar") return node;
  for (const child of node.children ?? []) {
    const found = sidebarNode(child);
    if (found) return found;
  }
  return null;
}

export function visibleSections(owner: AgentSettingsViewOwner) {
  const providersSelected = owner.sidebarSelection === "providers";
  const globalSelected = owner.sidebarSelection === "global";
  const loading = !providersSelected && !globalSelected && owner.loading && !owner.agents;
  const showAgent = !loading && !providersSelected && !globalSelected;
  const showProviders = !loading && providersSelected;
  return { providersSelected, loading, globalSelected, showAgent, showProviders };
}

export function selectedAgentRow(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
  unofficial: UnofficialAgentRow[],
): AgentSettingRow | UnofficialAgentRow | undefined {
  return [...rows, ...unofficial].find((row) => row.key === owner.sidebarSelection);
}

export function settingsViewport(owner: Pick<AgentSettingsViewOwner, "width">): SettingsViewport {
  const anchor = settingsAnchorState.get();
  const zoom = Number(settings()?.zoom) || 1;
  const currentLeft = sidebarLeft(anchor);
  return {
    anchor,
    zoom,
    currentLeft,
    pad: pagePadding(anchor, zoom, owner.width),
    pageWidth: owner.width || 0,
  };
}

function sidebarLeft(anchor: SettingsAnchor | null): number {
  const sidebar = anchor ? sidebarNode(layout()) : null;
  return sidebar?.hidden ? 0 : (sidebar?.size?.px ?? anchor?.left ?? 0);
}

function pagePadding(anchor: SettingsAnchor | null, zoom: number, ownerWidth: number): number {
  const width = anchor ? anchor.width / zoom : ownerWidth || 800;
  return width < AGENT_SETTINGS__NARROW_WIDTH_PX ? 12 : 24;
}
