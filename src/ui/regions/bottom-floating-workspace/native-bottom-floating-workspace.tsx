import { shortcutMatchesAction } from "@/config/definitions/core-mod-command";
import type { NativeElement } from "gpui-kit";
import { closeOverlay, keys, props, setShared, shared, theme } from "herdr";
import { run } from "@/apis/native/herdr/core-routing";
import { MOD__FLOATING_WORKSPACE_ID } from "@/config/definitions/mod-ids";
import { LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID } from "@/config/definitions/layout-ids";
import {
  FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_ID,
} from "@/config/definitions/ui-ids/floating-workspace-toggle-ids";
import * as UI from "@/config/ui-settings/bottom-floating-workspace-layout";
import { find, layoutTree } from "@/ui/regions/header/header-layout";
import {
  hideFooterSegment,
  showFooterSegment,
} from "@/ui/regions/bottom-status-bar/footer-segment-slots";
import { HoverTooltipArrow } from "@/ui/components/hover-tooltip";
import { FooterSegmentFit } from "@/ui/regions/bottom-status-bar/footer-segment-fit";

import { themeColor } from "@/ui/runtime/theme-color";
import { floatingWorkspaceToggle } from "@/ui/regions/bottom-floating-workspace/floating-workspace-toggle";
import { openFloatingWorkspaceMenu } from "@/ui/regions/bottom-floating-workspace/floating-workspace-menu";

const LOCATION_CHANGED_KEY = `${MOD__FLOATING_WORKSPACE_ID}.trigger-location-changed`;
const HIDDEN_KEY = `${MOD__FLOATING_WORKSPACE_ID}.hidden`;

export const FLOATING_WORKSPACE_MENU_COPY = {
  moveToFloating: "Move to Floating Button",
  moveToStatus: "Move to Status Bar",
  reset: "Reset position/size",
  hide: "Hide Floating Workspace",
} as const;

function menuItem(
  id: string,
  label: string,
  onClick: () => void,
  { heightPx = UI.FLOATING_WORKSPACE_TOGGLE__MENU_ITEM_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  const t = theme();
  return (
    <Button
      id={id}
      h={heightPx}
      px={12}
      flex
      items_center
      rounded={4}
      cursor_pointer
      role="menu_item"
      tab_index={0}
      accessibility_label={label}
      text_color={themeColor(t.foreground)}
      hover={(style) => style.bg(themeColor(t.hover))}
      on_click={onClick}
    >
      {label}
    </Button>
  );
}

function moveToggle(): void {
  const slot = find(layoutTree(), LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  if (slot?.hidden) showFooterSegment(LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  else hideFooterSegment(LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  setShared(LOCATION_CHANGED_KEY, Number(shared(LOCATION_CHANGED_KEY) ?? 0) + 1);
}

export function FloatingWorkspaceDropdownMenu(
  overlay: string,
  { widthPx = UI.FLOATING_WORKSPACE_TOGGLE__MENU_WIDTH_PX }: { widthPx?: number } = {},
): NativeElement {
  const closeMenu = () => closeOverlay(overlay);
  const slot = find(layoutTree(), LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  const locationLabel = slot?.hidden
    ? FLOATING_WORKSPACE_MENU_COPY.moveToStatus
    : FLOATING_WORKSPACE_MENU_COPY.moveToFloating;
  const t = theme();
  return (
    <v_flex
      id={FLOATING_WORKSPACE_TOGGLE__MENU_ID}
      w={widthPx}
      p={6}
      gap={2}
      rounded={6}
      border_1
      border_color={themeColor(t.border)}
      bg={themeColor(t.raised)}
      shadow_md
    >
      {menuItem(FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID, locationLabel, () => {
        moveToggle();
        closeMenu();
      })}
      {menuItem(
        FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID,
        FLOATING_WORKSPACE_MENU_COPY.reset,
        () => {
          setShared(`${MOD__FLOATING_WORKSPACE_ID}.layout`, null);
          closeMenu();
        },
      )}
      {menuItem(FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID, FLOATING_WORKSPACE_MENU_COPY.hide, () => {
        setShared(HIDDEN_KEY, true);
        if (shared(`${MOD__FLOATING_WORKSPACE_ID}.open`) === true)
          run(`${MOD__FLOATING_WORKSPACE_ID}.toggle`);
        closeMenu();
      })}
    </v_flex>
  );
}

export default class FloatingWorkspaceButton {
  private overlay: string | undefined;
  private tooltipArrow = new HoverTooltipArrow();
  private fit = new FooterSegmentFit(LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);

  init(): void {
    const input: unknown = props();
    if (
      typeof input === "object" &&
      input !== null &&
      "route" in input &&
      input.route === "floating-workspace-menu" &&
      "overlay" in input &&
      typeof input.overlay === "string"
    )
      this.overlay = input.overlay;
  }

  render(): NativeElement {
    if (this.overlay) return FloatingWorkspaceDropdownMenu(this.overlay);
    const slot = find(layoutTree(), LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
    if (slot?.hidden) return <div />;
    if (shared(HIDDEN_KEY) === true) return this.fit.render(null);
    const labelOpen = shared(`${MOD__FLOATING_WORKSPACE_ID}.open`) === true;
    const attention = !labelOpen && shared(`${MOD__FLOATING_WORKSPACE_ID}.attention`) === true;
    const chord =
      (keys() ?? []).find((key) =>
        shortcutMatchesAction(key.action, `${MOD__FLOATING_WORKSPACE_ID}.toggle`),
      )?.keys ?? "";
    return this.fit.render(
      floatingWorkspaceToggle(labelOpen, attention, chord, {
        onClick: () => {
          setShared(HIDDEN_KEY, false);
          run(`${MOD__FLOATING_WORKSPACE_ID}.toggle`);
        },
        onContextMenu: openFloatingWorkspaceMenu,
        arrow: this.tooltipArrow,
      }),
    );
  }
}
