import { shortcutMatchesAction } from "../../../config/definitions/core-mod-command.js";
import { div, type NativeElement } from "gpui-kit";
import { Button, v_flex } from "gpui-base";
import { closeOverlay, keys, props, setShared, shared, theme } from "herdr";
import { run } from "../../../services/host-roles/core-routing.js";
import { MOD__FLOATING_WORKSPACE_ID } from "../../../config/definitions/mod-ids.js";
import { LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID } from "../../../config/definitions/layout-ids.js";
import {
  FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_ID,
} from "../../../config/definitions/ui-ids/floating-workspace-toggle-ids.js";
import * as UI from "../../../config/ui-settings/bottom-floating-workspace-layout.js";
import { find, layoutTree } from "../../../composables/tab-bar/header-layout.js";
import {
  hideFooterSegment,
  showFooterSegment,
} from "../../../composables/bottom-status-bar/footer-segment-slots.js";
import { HoverTooltipArrow } from "../../extensions/hover-tooltip.js";
import { FooterSegmentFit } from "../bottom-status-bar/footer-segment-fit.js";

import { themeColor } from "../../extensions/theme-color.js";
import { floatingWorkspaceToggle } from "./floating-workspace-toggle.js";
import { openFloatingWorkspaceMenu } from "./floating-workspace-menu.js";

const LOCATION_CHANGED_KEY = `${MOD__FLOATING_WORKSPACE_ID}.trigger-location-changed`;
const HIDDEN_KEY = `${MOD__FLOATING_WORKSPACE_ID}.hidden`;

export const FLOATING_WORKSPACE_MENU_COPY = {
  moveToFloating: "Move to Floating Button",
  moveToStatus: "Move to Status Bar",
  reset: "Reset position/size",
  hide: "Hide Floating Workspace",
} as const;

function menuItem(id: string, label: string, onClick: () => void): NativeElement {
  const t = theme();
  return Button.new(id)
    .h(UI.FLOATING_WORKSPACE_TOGGLE__MENU_ITEM_HEIGHT_PX)
    .px(12)
    .flex()
    .items_center()
    .rounded(4)
    .cursor_pointer()
    .role("menu_item")
    .tab_index(0)
    .accessibility_label(label)
    .text_color(themeColor(t.foreground))
    .hover((style) => style.bg(themeColor(t.hover)))
    .on_click(onClick)
    .child(label);
}

function moveToggle(): void {
  const slot = find(layoutTree(), LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  if (slot?.hidden) showFooterSegment(LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  else hideFooterSegment(LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  setShared(LOCATION_CHANGED_KEY, Number(shared(LOCATION_CHANGED_KEY) ?? 0) + 1);
}

function menuView(overlay: string): NativeElement {
  const closeMenu = () => closeOverlay(overlay);
  const slot = find(layoutTree(), LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
  const locationLabel = slot?.hidden
    ? FLOATING_WORKSPACE_MENU_COPY.moveToStatus
    : FLOATING_WORKSPACE_MENU_COPY.moveToFloating;
  const t = theme();
  return v_flex()
    .id(FLOATING_WORKSPACE_TOGGLE__MENU_ID)
    .w(UI.FLOATING_WORKSPACE_TOGGLE__MENU_WIDTH_PX)
    .p(6)
    .gap(2)
    .rounded(6)
    .border_1()
    .border_color(themeColor(t.border))
    .bg(themeColor(t.raised))
    .shadow_md()
    .children([
      menuItem(FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID, locationLabel, () => {
        moveToggle();
        closeMenu();
      }),
      menuItem(FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID, FLOATING_WORKSPACE_MENU_COPY.reset, () => {
        setShared(`${MOD__FLOATING_WORKSPACE_ID}.layout`, null);
        closeMenu();
      }),
      menuItem(FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID, FLOATING_WORKSPACE_MENU_COPY.hide, () => {
        setShared(HIDDEN_KEY, true);
        if (shared(`${MOD__FLOATING_WORKSPACE_ID}.open`) === true)
          run(`${MOD__FLOATING_WORKSPACE_ID}.toggle`);
        closeMenu();
      }),
    ]);
}

export default class BottomFloatingWorkspace {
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
    if (this.overlay) return menuView(this.overlay);
    const slot = find(layoutTree(), LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID);
    if (slot?.hidden) return div();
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
