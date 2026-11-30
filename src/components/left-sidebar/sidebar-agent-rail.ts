                                                                                                   

import { v_flex, ScrollHandle } from "gpui-base";
import { shared, setShared, layout } from "herdr";
import { railView, type RailOwner, type RailTheme, type ProviderRow } from "./agent-rail-view.js";
import type { RailRow } from "./agent-rail.js";

type LayoutNode = { id?: string; active?: string; hidden?: boolean; children?: LayoutNode[] };
const find = (n: LayoutNode | null | undefined, id: string): LayoutNode | null => { if (n?.id === id) return n; for (const c of n?.children ?? []) { const r = find(c, id); if (r) return r; } return null; };

function isLayoutNode(value: unknown): value is LayoutNode {
  return typeof value === "object" && value !== null && ("id" in value || "children" in value || "active" in value || "hidden" in value);
}

function railRows(value: unknown): RailRow[] {
  return Array.isArray(value) ? value.filter((row): row is RailRow => typeof row === "object" && row !== null && "key" in row && typeof row.key === "string") : [];
}

function providerRows(value: unknown): ProviderRow[] {
  return Array.isArray(value) ? value.filter((row): row is ProviderRow => typeof row === "object" && row !== null && "id" in row && typeof row.id === "string") : [];
}

export function agentSettingsOpen(): boolean {
  const rootValue: unknown = layout();
  const root = isLayoutNode(rootValue) ? rootValue : null;
  const nav = find(root, "sidebar-top");
  return find(root, "center-stack")?.active === "agent-settings" && (!nav || Boolean(nav.hidden));
}

export function agentRailOwner(): RailOwner {
  return {
    railHover: null,
    officialRailScroll: ScrollHandle.new(),
    unofficialRailScroll: ScrollHandle.new(),
    providerRailScroll: ScrollHandle.new(),
    providerRailOpen: true,
    railDrag: null,
    get litellmEnabled() { return shared("agent-manager.litellm-enabled") === true; },
    get railSelection() {
      const selected: unknown = shared("agent-manager.selected");
      return typeof selected === "object" && selected !== null && "key" in selected && typeof selected.key === "string" ? selected.key : "global";
    },
    selectRail: (key: string) => setShared("agent-manager.open-agent", { key }),
    toggleEnabled: (row: RailRow) => setShared("agent-manager.toggle-agent", { key: row.key }),
  };
}

export function leftSidebarAgentRail(host: { agentRail: RailOwner }, t: RailTheme) {
  const inventory: unknown = shared("agent-manager.inventory");
  const inventoryRecord = typeof inventory === "object" && inventory !== null ? inventory : {};
                                                                                                     
  const official = railRows("agents" in inventoryRecord ? inventoryRecord.agents : undefined);
  const unofficial = railRows("unofficial" in inventoryRecord ? inventoryRecord.unofficial : undefined);
  const providerValue: unknown = shared("agent-manager.providers");
  const providers = providerRows(providerValue);
  return v_flex().size_full().min_h(0).items_start().child(railView(host.agentRail, official, unofficial, providers, t).h_full());
}
