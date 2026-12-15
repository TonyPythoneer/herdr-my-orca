import { ScrollHandle } from "gpui-base";
import { type Context } from "gpui-kit";
import { layout } from "herdr";
import {
  agentInventoryState,
  agentLitellmEnabledState,
  agentOpenState,
  agentProvidersState,
  agentSelectedState,
  agentToggleState,
} from "@/app/stores/agents/agent-manager-state";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID,
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__USAGE_STATS_PAGE_ID,
} from "@/settings/definitions/layout-ids";
import { GLOBAL_SELECTION_KEY } from "@/settings/definitions/agent-settings-selection";
import AgentListView from "@/app/components/left-sidebar/AgentListView.herdr";
import type { AgentListOwner, ProviderRow } from "@/app/components/left-sidebar/agent-list-view";
import type { AgentListRow } from "@/app/components/left-sidebar/agent-list";
import UsageStatsRail from "@/app/components/left-sidebar/UsageStatsRail.herdr";
import { usageStatsRailState, usageStatsScopeState } from "@/app/stores/usage/usage-stats-state";
import { USAGE_STATS__ALL_SCOPE } from "@/settings/definitions/usage-stats-storage";

type LayoutNode = { id?: string; active?: string; hidden?: boolean; children?: LayoutNode[] };

function find(n: LayoutNode | null | undefined, id: string): LayoutNode | null {
  if (n?.id === id) return n;
  for (const child of n?.children ?? []) {
    const result = find(child, id);
    if (result) return result;
  }
  return null;
}

function isLayoutNode(value: unknown): value is LayoutNode {
  return (
    typeof value === "object" &&
    value !== null &&
    ("id" in value || "children" in value || "active" in value || "hidden" in value)
  );
}

function agentRows(value: unknown): AgentListRow[] {
  return Array.isArray(value)
    ? value.filter(
        (row): row is AgentListRow =>
          typeof row === "object" && row !== null && "key" in row && typeof row.key === "string",
      )
    : [];
}

function providerRows(value: unknown): ProviderRow[] {
  return Array.isArray(value)
    ? value.filter(
        (row): row is ProviderRow =>
          typeof row === "object" && row !== null && "id" in row && typeof row.id === "string",
      )
    : [];
}

function settingsPageOpen(page: string): boolean {
  const rootValue: unknown = layout();
  const root = isLayoutNode(rootValue) ? rootValue : null;
  const nav = find(root, LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID);
  return find(root, LAYOUT__MAIN_CONTENT_ID)?.active === page && (!nav || Boolean(nav.hidden));
}

export function agentSettingsOpen(): boolean {
  return settingsPageOpen(LAYOUT__AGENT_SETTINGS_PAGE_ID);
}

export function usageStatsOpen(): boolean {
  return settingsPageOpen(LAYOUT__USAGE_STATS_PAGE_ID);
}

export function agentListOwner(): AgentListOwner {
  return {
    hoveredAgentId: null,
    agentListControlHover: null,
    agentListDrag: null,
    agentListDisplayed: {},
    get agentListSelection() {
      const selected = agentSelectedState.get();
      return selected?.key ?? GLOBAL_SELECTION_KEY;
    },
    officialAgentListOpen: true,
    unofficialAgentListOpen: true,
    providerAgentListOpen: true,
    officialAgentListScroll: ScrollHandle.new(),
    unofficialAgentListScroll: ScrollHandle.new(),
    providerAgentListScroll: ScrollHandle.new(),
    get litellmEnabled() {
      return agentLitellmEnabledState.get();
    },
    selectAgentList(key: string, _cx: Context) {
      agentOpenState.set({ key });
    },
    toggleEnabled(row: AgentListRow, _cx: Context) {
      agentToggleState.set({ key: row.key });
    },
  };
}

export function leftSidebarAgentList(host: { agentList: AgentListOwner }) {
  const inventory = agentInventoryState.get();
  const inventoryRecord = inventory !== null ? inventory : {};
  const official = agentRows("agents" in inventoryRecord ? inventoryRecord.agents : undefined);
  const unofficial = agentRows(
    "unofficial" in inventoryRecord ? inventoryRecord.unofficial : undefined,
  );
  const providerValue: unknown = agentProvidersState.get();
  const providers = providerRows(providerValue);
  return AgentListView({ owner: host.agentList, official, unofficial, providers }).h_full();
}

const ALL_RAIL_ROW = { key: USAGE_STATS__ALL_SCOPE, name: "All providers", label: "All providers" };

function selectUsageStatsScope(key: string): void {
  if (usageStatsScopeState.get() !== key) usageStatsScopeState.set(key);
}

export function leftSidebarUsageStatsRail(host: { agentList: AgentListOwner }) {
  const rows = usageStatsRailState.get();
  const all = rows.find((row) => row.key === USAGE_STATS__ALL_SCOPE) ?? ALL_RAIL_ROW;
  const agents = rows.filter((row) => row.key !== USAGE_STATS__ALL_SCOPE);
  const scope = usageStatsScopeState.get();
  const selected = agents.some((row) => row.key === scope) ? scope : USAGE_STATS__ALL_SCOPE;
  return UsageStatsRail({
    owner: host.agentList,
    all,
    agents,
    selected,
    onSelect: selectUsageStatsScope,
  }).h_full();
}
