import { type Color, type MouseButtonEvent, type Point, type Size } from "gpui-kit";
import { closeOverlay } from "herdr";
import { openOverlay } from "@/app/apis/native/herdr/core-routing";
import { MOD__BOTTOM_RESOURCE_MANAGER_ID } from "@/settings/definitions/mod-ids";
import {
  PRODUCT_ASSET__BOTTOM_BAR_ROTATE_CW_SVG,
  PRODUCT_ASSET__BOTTOM_BAR_TRASH_2_SVG,
} from "@/settings/definitions/product-assets";
import { CONTEXT_MENU__DESTRUCTIVE_COLOR } from "@/settings/ui-settings/context-menu";
import {
  RESOURCE_MANAGER__KILL_ALL_ITEM_ID,
  RESOURCE_MANAGER__KILL_NON_AGENTS_ITEM_ID,
  RESOURCE_MANAGER__RESTART_DAEMON_ITEM_ID,
} from "@/settings/definitions/ui-ids/resource-manager-ids";

export type ResourceManagerAction = "restart-daemon" | "kill-all" | "kill-non-agents";

let menuOverlayId: string | null = null;

export const MENU_PADDING_PX = 6;
export const MENU_ROW_HEIGHT_PX = 26;
export const ACTIONS_MENU_WIDTH_PX = 320;

const MENU_GAP_PX = 4;
const MENU_MARGIN_PX = 8;

export const MENU_ITEMS: ReadonlyArray<{
  action: ResourceManagerAction;
  icon: string;
  id: string;
  label: string;
  destructive?: boolean;
}> = [
  {
    action: "restart-daemon",
    icon: PRODUCT_ASSET__BOTTOM_BAR_ROTATE_CW_SVG,
    id: RESOURCE_MANAGER__RESTART_DAEMON_ITEM_ID,
    label: "Restart local daemon…",
  },
  {
    action: "kill-all",
    icon: PRODUCT_ASSET__BOTTOM_BAR_TRASH_2_SVG,
    id: RESOURCE_MANAGER__KILL_ALL_ITEM_ID,
    label: "Kill all sessions",
    destructive: true,
  },
  {
    action: "kill-non-agents",
    icon: PRODUCT_ASSET__BOTTOM_BAR_TRASH_2_SVG,
    id: RESOURCE_MANAGER__KILL_NON_AGENTS_ITEM_ID,
    label: "Kill all terminals (except agents)…",
  },
];

const ACTIONS_MENU_HEIGHT_PX = MENU_ITEMS.length * MENU_ROW_HEIGHT_PX + 2 * MENU_PADDING_PX + 2;

type TriggerBounds = MouseButtonEvent["bounds"];

let menuTrigger: TriggerBounds;

export function rememberActionsMenuTrigger(
  event: Pick<MouseButtonEvent, "bounds" | "position">,
): void {
  menuTrigger = event.bounds ?? { ...event.position, width: 1, height: 1 };
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

export function actionsMenuPlacement(trigger: TriggerBounds, size: Size, viewport: Size): Point {
  const maxX = viewport.width - MENU_MARGIN_PX - size.width;
  const maxY = viewport.height - MENU_MARGIN_PX - size.height;
  if (!trigger) return { x: Math.max(MENU_MARGIN_PX, maxX), y: MENU_MARGIN_PX };
  const below = trigger.y + trigger.height + MENU_GAP_PX;
  const above = trigger.y - MENU_GAP_PX - size.height;
  const y = below <= maxY || above < MENU_MARGIN_PX ? below : above;
  return {
    x: clamp(trigger.x + trigger.width - size.width, MENU_MARGIN_PX, maxX),
    y: clamp(y, MENU_MARGIN_PX, maxY),
  };
}

export function openResourceManagerActionsMenu(): void {
  const size = { width: ACTIONS_MENU_WIDTH_PX, height: ACTIONS_MENU_HEIGHT_PX };
  const viewport = (
    globalThis.window as { viewport_size?(): { width: number; height: number } } | undefined
  )?.viewport_size?.() ?? { width: 1280, height: 800 };
  const at = actionsMenuPlacement(menuTrigger, size, viewport);
  menuOverlayId = openOverlay({
    mod: MOD__BOTTOM_RESOURCE_MANAGER_ID,
    kind: "popup",
    key: "actions-menu",
    ...size,
    at,
    props: { route: "actions-menu" },
  });
}

export function destructiveColor(): Color {
  const appearance = (globalThis.window as { appearance?(): string } | undefined)?.appearance?.();
  return CONTEXT_MENU__DESTRUCTIVE_COLOR[appearance === "light" ? "light" : "dark"];
}

export function destructiveHoverColor(red: Color): Color {
  return `${red}${red === CONTEXT_MENU__DESTRUCTIVE_COLOR.light ? "1a" : "33"}`;
}

export function closeActionsMenu(): void {
  if (menuOverlayId) closeOverlay(menuOverlayId);
  menuOverlayId = null;
}
