import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { NEW_TAB_MENU__ASSET_PATHS } from "@/settings/definitions/new-tab-menu-assets";
import type { Context, FocusHandle, KeyEvent, MouseMoveEvent } from "gpui-kit";
import type { Model } from "@/app/runtime/model";
import type { AgentRow } from "@/app/overlays/new-tab-menu/rows";
import type { createNewTabMenuModelSelection } from "@/app/overlays/new-tab-menu/new-tab-menu-model-selection";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

export type MenuRow = {
  label: string;
  icon?: string;
  image?: string;
  hint?: string;
  tip?: string;
  section?: string;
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
  hoverAgent: AgentRow | null;
  hoveredItemId: string | null;
  tipHot: string | null;
  cursorVisible: boolean;
  handle: FocusHandle;
  modelSelection: ReturnType<typeof createNewTabMenuModelSelection>;
  agentRows(): MenuRow[];
  agentGroups(): { official: MenuRow[]; unofficial: MenuRow[] };
  createRows(): MenuRow[];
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
  return sharedAssetPath(PRODUCT_ASSET_PREFIX__ASSETS, NEW_TAB_MENU__ASSET_PATHS, path);
}

export function iconTooltip(row: MenuRow): string | undefined {
  if (row.config || row.tip) return undefined;
  return row.hint ? `${row.label}  ${row.hint}` : row.label;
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
