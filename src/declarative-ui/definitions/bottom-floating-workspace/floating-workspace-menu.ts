import { coreModRef } from "../../../config/definitions/core-mod-roles.js";
import type { MouseButtonEvent } from "gpui-kit";
import { openOverlay } from "../../../services/host-roles/core-routing.js";
import { MOD__BOTTOM_FLOATING_WORKSPACE_ID } from "../../../config/definitions/mod-ids.js";
import * as UI from "../../../config/ui-settings/bottom-floating-workspace-layout.js";
import { footerPopoverPosition } from "../../../composables/bottom-status-bar/footer-popover-placement.js";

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
