import { coreModRef } from "../../../config/definitions/core-mod-roles";
import type { MouseButtonEvent } from "gpui-kit";
import { openOverlay } from "../../../apis/native/herdr/core-routing";
import { MOD__BOTTOM_FLOATING_WORKSPACE_ID } from "../../../config/definitions/mod-ids";
import * as UI from "../../../config/ui-settings/bottom-floating-workspace-layout";
import { footerPopoverPosition } from "../bottom-status-bar/footer-popover-placement";

declare const window: { viewport_size(): { width: number; height: number } };

export function openFloatingWorkspaceMenu(event: MouseButtonEvent): string {
  const size = {
    width: UI.FLOATING_WORKSPACE_TOGGLE__MENU_WIDTH_PX,
    height: UI.FLOATING_WORKSPACE_TOGGLE__MENU_HEIGHT_PX,
  };
  const at = footerPopoverPosition(
    { bounds: event.bounds, position: event.position },
    {
      side: "top",
      align: "start",
      offset: UI.FLOATING_WORKSPACE_TOGGLE__MENU_OFFSET_PX,
      size,
      collisionPadding: { top: 8, right: 8, bottom: 32, left: 8 },
    },
    window.viewport_size(),
  );
  return openOverlay({
    ...coreModRef(MOD__BOTTOM_FLOATING_WORKSPACE_ID, { route: "floating-workspace-menu" }),
    kind: "popup",
    key: "floating-workspace-menu",
    ...size,
    at,
  });
}
