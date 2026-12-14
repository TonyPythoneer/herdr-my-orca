import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { NEW_TAB_MENU__ASSET_PATHS } from "@/settings/definitions/new-tab-menu-assets";
import { NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT } from "@/settings/ui-settings/new-tab-menu";
import type { Context, FocusHandle, KeyEvent, MouseMoveEvent } from "gpui-kit";
import type { Model } from "@/app/runtime/model";
import type { AgentRow } from "@/app/overlays/new-tab-menu/rows";
import type { createNewTabMenuModelSelection } from "@/app/overlays/new-tab-menu/new-tab-menu-model-selection";

export type MenuRow = {
  label: string;
  icon?: string;
  image?: string;
  hint?: string;
  tip?: string;
  section?: string;
  settings?: boolean;
  disabled?: boolean;
  sep?: boolean;
  id: string;
  config?: AgentRow;
  program?: AgentRow;
  run?: () => void;
  stay?: (cx: Context) => void;
};

export type NewTabMenuOwner = {
  input: Model;
  at: number;
  agentAt: number;
  hoverAgent: AgentRow | null;
  hoveredItemId: string | null;
  tipHot: string | null;
  cursorVisible: boolean;
  handle: FocusHandle;
  modelSelection: ReturnType<typeof createNewTabMenuModelSelection>;
  agentRows(): MenuRow[];
  agentGroups(): { official: MenuRow[]; unofficial: MenuRow[]; settings: MenuRow | undefined };
  createRows(): MenuRow[];
  menuWidth(n: number): number;
  wheel(rows: number): { start: number; rows: MenuRow[] };
  move(dir: number): void;
  back(): void;
  choose(i: number, cx: Context): void;
  closeAgentLaunchOptions(): void;
  openHover(): void;
  trackBounds(e: MouseMoveEvent): void;
  trackMenu(e: MouseMoveEvent): void;
  handleMouseDownOut(): void;
  handleKeyDown(e: KeyEvent, cx: Context, picking: AgentRow | null): void;
};

export function sharedAsset(path: string): string {
  return (
    NEW_TAB_MENU__ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

export function iconTooltip(row: MenuRow): string | undefined {
  if (row.config || row.tip) return undefined;
  return row.hint ? `${row.label}  ${row.hint}` : row.label;
}

export function scrollAgents(menu: NewTabMenuOwner, dir: number): void {
  const last = Math.max(0, menu.agentRows().length - NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT);
  const next = Math.max(0, Math.min(menu.agentAt + dir, last));
  if (next === menu.agentAt) return;
  menu.agentAt = next;
  menu.hoverAgent = null;
  menu.closeAgentLaunchOptions();
}

export function hoverMenuItem(
  menu: NewTabMenuOwner,
  row: MenuRow,
  index: number,
): (hovered: boolean, cx: Context) => void {
  return (hovered, cx) => {
    if (hovered) menu.hoveredItemId = row.id;
    else if (menu.hoveredItemId === row.id) menu.hoveredItemId = null;
    if (!hovered || index < 0 || (menu.at === index && menu.cursorVisible)) return;
    menu.at = index;
    menu.cursorVisible = true;
    cx.notify();
  };
}
