import { ScrollHandle } from "gpui-base";
import { type Context } from "gpui-kit";
import { layout, shared, setShared } from "herdr";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID,
  LAYOUT__MAIN_CONTENT_ID,
} from "@/config/definitions/layout-ids";
import { GLOBAL_SELECTION_KEY } from "@/config/definitions/agent-settings-selection";
import {
  agentListView,
  type AgentListOwner,
  type AgentListTheme,
  type ProviderRow,
} from "@/ui/regions/left-sidebar/agent-list-view";
import type { AgentListRow } from "@/ui/regions/left-sidebar/agent-list";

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

export function agentSettingsOpen(): boolean {
  const rootValue: unknown = layout();
  const root = isLayoutNode(rootValue) ? rootValue : null;
  const nav = find(root, LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID);
  return (
    find(root, LAYOUT__MAIN_CONTENT_ID)?.active === LAYOUT__AGENT_SETTINGS_PAGE_ID &&
    (!nav || Boolean(nav.hidden))
  );
}

export function agentListOwner(): AgentListOwner {
  return {
    hoveredAgentId: null,
    agentListControlHover: null,
    agentListDrag: null,
    agentListDisplayed: {},
    get agentListSelection() {
      const selected: unknown = shared("agent-manager.selected");
      return typeof selected === "object" &&
        selected !== null &&
        "key" in selected &&
        typeof selected.key === "string"
        ? selected.key
        : GLOBAL_SELECTION_KEY;
    },
    officialAgentListOpen: true,
    unofficialAgentListOpen: true,
    providerAgentListOpen: true,
    officialAgentListScroll: ScrollHandle.new(),
    unofficialAgentListScroll: ScrollHandle.new(),
    providerAgentListScroll: ScrollHandle.new(),
    get litellmEnabled() {
      return shared("agent-manager.litellm-enabled") === true;
    },
    selectAgentList(key: string, _cx: Context) {
      setShared("agent-manager.open-agent", { key });
    },
    toggleEnabled(row: AgentListRow, _cx: Context) {
      setShared("agent-manager.toggle-agent", { key: row.key });
    },
  };
}

export function leftSidebarAgentList(host: { agentList: AgentListOwner }, t: AgentListTheme) {
  const inventory: unknown = shared("agent-manager.inventory");
  const inventoryRecord = typeof inventory === "object" && inventory !== null ? inventory : {};
  const official = agentRows("agents" in inventoryRecord ? inventoryRecord.agents : undefined);
  const unofficial = agentRows(
    "unofficial" in inventoryRecord ? inventoryRecord.unofficial : undefined,
  );
  const providerValue: unknown = shared("agent-manager.providers");
  const providers = providerRows(providerValue);
  return agentListView(host.agentList, official, unofficial, providers, t).h_full();
}
