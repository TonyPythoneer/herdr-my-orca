import { type Color, type Context, type MouseMoveEvent } from "gpui-kit";
import type { ScrollHandle } from "gpui-base";
import { appHome } from "herdr";
import { PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG } from "@/settings/definitions/product-assets";
import { PROVIDER_SELECTION_KEY_PREFIX } from "@/settings/definitions/agent-settings-selection";
import * as SidebarUI from "@/settings/ui-settings/agent-settings/sidebar";
import {
  agentListGeometry,
  type AgentListGeometry,
  type AgentListRow,
} from "@/app/components/left-sidebar/agent-list";
import {
  dragSlot,
  moveInOrder,
  persistAgentListOrder,
  readAgentListOrder,
} from "@/app/stores/agent/sidebar-order";

export type AgentListTheme = {
  accent: Color;
  blocked: Color;
  border: Color;
  dim: Color;
  done: Color;
  foreground: Color;
  hover: Color;
  muted: Color;
  raised: Color;
  ring: Color;
  surface: Color;
};

export type ProviderRow = {
  id: string;
  name?: string;
  health?: string | null;
  iconPath?: string | null;
};

export type AgentListOwner = {
  hoveredAgentId: string | null;
  agentListControlHover?: string | null;
  agentListDrag?: {
    group: "unofficial" | "providers";
    key: string;
    base: string[];
    pressOffset: number;
    pointerY: number;
  } | null;
  agentListDisplayed?: { unofficial?: string[]; providers?: string[] };
  agentListSelection: string;
  readonly litellmEnabled: boolean;
  officialAgentListOpen?: boolean;
  unofficialAgentListOpen?: boolean;
  providerAgentListOpen?: boolean;
  officialAgentListScroll: ScrollHandle;
  unofficialAgentListScroll: ScrollHandle;
  providerAgentListScroll: ScrollHandle;
  selectAgentList(key: string, cx: Context): void;
  toggleEnabled(row: AgentListRow, cx: Context): void;
};

export type AgentListState = {
  global: boolean;
  selected: boolean;
  hovered: boolean;
  logoButtonHovered: boolean;
  geometry: AgentListGeometry;
  label: string;
};

export type ProviderState = {
  id: string;
  key: string;
  label: string;
  health: string;
  src: string;
  geometry: AgentListGeometry;
  selected: boolean;
  hovered: boolean;
};

export type AgentListSwapGroup = "unofficial" | "providers";

export const MOTION = { duration: 200, easing: "ease-out" } as const;
export const LITELLM_ICON = PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG;
export const LOGO_BUTTON_RIGHT =
  (SidebarUI.SIDEBAR__WIDTH_PX + SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX) / 2;
export const HEALTH_LABEL: Record<string, string | undefined> = {
  healthy: "Healthy",
  checking: "Checking",
  unhealthy: "Unhealthy",
  unknown: "Not checked",
};

export const stopScrollWheel = (_event: unknown, cx: Context) => cx.stop_propagation();

export function hoverTracker(owner: AgentListOwner, key: string) {
  return (inside: boolean, cx: Context) => {
    if (!inside && owner.hoveredAgentId !== key) return;
    const next = inside ? key : null;
    if (next === owner.hoveredAgentId) return;
    owner.hoveredAgentId = next;
    cx.notify();
  };
}

export function getAgentSelectionState(owner: AgentListOwner, row: AgentListRow): AgentListState {
  const global = row.key === "global";
  const selected = owner.agentListSelection === row.key;
  const hovered = owner.hoveredAgentId === row.key;
  return {
    global,
    selected,
    hovered,
    logoButtonHovered: hovered && owner.agentListControlHover !== row.key,
    geometry: agentListGeometry(selected, hovered),
    label: global ? "Global Agent Settings" : (row.name ?? ""),
  };
}

export function providerState(owner: AgentListOwner, provider: ProviderRow): ProviderState {
  const key = `${PROVIDER_SELECTION_KEY_PREFIX}${provider.id}`;
  const selected = owner.agentListSelection === key;
  const hovered = owner.hoveredAgentId === key;
  const health = provider.health ?? "unknown";
  const home = `${appHome()}/`;
  const iconPath = provider.iconPath ?? "";
  return {
    id: provider.id,
    key,
    selected,
    hovered,
    health,
    geometry: agentListGeometry(selected, hovered),
    label: `${provider.name || "Model provider"} · ${HEALTH_LABEL[health] ?? "Not checked"}`,
    src: iconPath.startsWith(home) ? iconPath.slice(home.length) : iconPath,
  };
}

export function controlHover(
  owner: AgentListOwner,
  key: string,
  hovered: boolean,
  cx: Context,
): void {
  const next = hovered ? key : null;
  if (next === (owner.agentListControlHover ?? null)) return;
  owner.agentListControlHover = next;
  cx.notify();
}

export function handleSidebarDragStart(
  owner: AgentListOwner,
  group: AgentListSwapGroup,
  key: string,
  pressOffset: number,
  cx: Context,
): void {
  const base = owner.agentListDisplayed?.[group] ?? [];
  const index = base.indexOf(key);
  if (index < 0) return;
  owner.agentListDrag = {
    group,
    key,
    base,
    pressOffset,
    pointerY: index * SidebarUI.ROW__HEIGHT_PX + pressOffset,
  };
  cx.notify();
}

export function handleSidebarDragMove(
  owner: AgentListOwner,
  group: AgentListSwapGroup,
  e: MouseMoveEvent,
  cx: Context,
): void {
  const drag = owner.agentListDrag;
  if (!drag || drag.group !== group) return;
  drag.pointerY = e.local_position?.y ?? drag.pointerY;
  cx.notify();
}

export function handleSidebarDragEnd(owner: AgentListOwner, cx: Context): void {
  const drag = owner.agentListDrag;
  owner.agentListDrag = null;
  if (drag) {
    const target = dragSlot(
      drag.pointerY,
      drag.pressOffset,
      SidebarUI.ROW__HEIGHT_PX,
      drag.base.length,
    );
    const next = moveInOrder(drag.base, drag.key, target);
    if (next.some((key, i) => key !== drag.base[i])) {
      persistAgentListOrder({ ...readAgentListOrder(), [drag.group]: next });
    }
  }
  cx.notify();
}
