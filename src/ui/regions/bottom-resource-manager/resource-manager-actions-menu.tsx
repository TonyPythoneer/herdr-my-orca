import {
  type Color,
  type MouseButtonEvent,
  type NativeElement,
  type Point,
  type Size,
} from "gpui-kit";
import { closeOverlay, theme } from "herdr";
import { openOverlay } from "@/apis/native/herdr/core-routing";
import { MOD__BOTTOM_RESOURCE_MANAGER_ID } from "@/config/definitions/mod-ids";
import {
  PRODUCT_ASSET__BOTTOM_BAR_ROTATE_CW_SVG,
  PRODUCT_ASSET__BOTTOM_BAR_TRASH_2_SVG,
} from "@/config/definitions/product-assets";
import { CONTEXT_MENU__DESTRUCTIVE_COLOR } from "@/config/ui-settings/context-menu";
import {
  RESOURCE_MANAGER__ACTIONS_MENU_ID,
  RESOURCE_MANAGER__CANCEL_END_BUTTON_ID,
  RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID,
  RESOURCE_MANAGER__KILL_ALL_ITEM_ID,
  RESOURCE_MANAGER__KILL_NON_AGENTS_ITEM_ID,
  RESOURCE_MANAGER__RESTART_DAEMON_ITEM_ID,
} from "@/config/definitions/ui-ids/resource-manager-ids";
import { themeColor } from "@/ui/runtime/theme-color";
import { DialogButton } from "@/ui/components/dialog-button";

export type ResourceManagerAction = "restart-daemon" | "kill-all" | "kill-non-agents";

let menuOverlayId: string | null = null;

const MENU_PADDING_PX = 6;
const MENU_ROW_HEIGHT_PX = 26;

const ACTIONS_MENU_WIDTH_PX = 280;
const MENU_GAP_PX = 4;
const MENU_MARGIN_PX = 8;

const MENU_ITEMS: ReadonlyArray<{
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

function destructiveHoverColor(red: Color): Color {
  return themeColor(`${red}${red === CONTEXT_MENU__DESTRUCTIVE_COLOR.light ? "1a" : "33"}`);
}

type ActionsMenuSizes = { itemIconSizePx?: number; menuWidthPx?: number; rowHeightPx?: number };

export function ResourceManagerActionsDropdownMenu(
  onSelect: (action: ResourceManagerAction) => void,
  {
    itemIconSizePx = 14,
    menuWidthPx = ACTIONS_MENU_WIDTH_PX,
    rowHeightPx = MENU_ROW_HEIGHT_PX,
  }: ActionsMenuSizes = {},
): NativeElement {
  const t = theme();
  const red = destructiveColor();
  const redHover = destructiveHoverColor(red);
  return (
    <v_flex
      id={RESOURCE_MANAGER__ACTIONS_MENU_ID}
      w={menuWidthPx}
      p={MENU_PADDING_PX}
      gap={0}
      bg={themeColor(t.popover)}
      border_1
      border_color={themeColor(t.border)}
      rounded={12}
      text_size={13}
      line_height="16px"
    >
      {MENU_ITEMS.map((item) => (
        <Button
          id={item.id}
          role="menu_item"
          accessibility_label={item.label}
          h={rowHeightPx}
          w_full
          flex
          items_center
          justify_start
          px={10}
          gap={8}
          rounded={6}
          cursor_pointer
          text_color={item.destructive ? red : themeColor(t.foreground)}
          hover={(style) => style.bg(item.destructive ? redHover : themeColor(t.hover))}
          on_click={(_event, cx) => {
            cx.notify();
            onSelect(item.action);
          }}
        >
          <svg
            path={item.icon}
            size={itemIconSizePx}
            flex_none
            text_color={item.destructive ? red : themeColor(t.muted)}
          />
          <div min_w={0} truncate>
            {item.label}
          </div>
        </Button>
      ))}
    </v_flex>
  );
}

export function ResourceManagerActionConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  destructive = false,
  widthPx = 420,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
  widthPx?: number;
}): NativeElement {
  const t = theme();
  return (
    <v_flex
      role="alert_dialog"
      p={16}
      gap={12}
      w={widthPx}
      bg={themeColor(t.popover)}
      border_1
      border_color={themeColor(t.border)}
      rounded_md
    >
      <div font_semibold>{title}</div>
      <div text_color={themeColor(t.muted)}>{body}</div>
      <h_flex justify_end gap={8}>
        {DialogButton({
          id: RESOURCE_MANAGER__CANCEL_END_BUTTON_ID,
          label: "Cancel",
          ...{
            t: { foreground: themeColor(t.foreground) },
            onActivate: onCancel,
          },
        })}
        {DialogButton({
          id: RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID,
          label: confirmLabel,
          ...{
            t: { foreground: destructive ? "#ffffff" : themeColor(t.foreground) },
            bg: destructive ? destructiveColor() : themeColor(t.accent),
            onActivate: onConfirm,
          },
        })}
      </h_flex>
    </v_flex>
  );
}

export function closeActionsMenu(): void {
  if (menuOverlayId) closeOverlay(menuOverlayId);
  menuOverlayId = null;
}
