import { USAGE_POPOVER__MARGIN_PX } from "@/settings/ui-settings/bottom-status-bar-layout";
import * as RosterUI from "@/settings/ui-settings/usage-roster-layout";

export type WindowSize = { width: number; height: number };

export function viewportSize(): WindowSize {
  return (
    (globalThis.window as { viewport_size?(): WindowSize } | undefined)?.viewport_size?.() ?? {
      width: 1280,
      height: 800,
    }
  );
}

export function rosterWidth(viewportWidth: number): number {
  const available = Math.max(1, viewportWidth - 2 * USAGE_POPOVER__MARGIN_PX);
  const sideBySide = available >= 2 * RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
  const reserved = RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX + 2 * USAGE_POPOVER__MARGIN_PX;
  const rosterSpace = sideBySide
    ? Math.max(Math.floor(available / 2), available - reserved)
    : available;
  return Math.min(RosterUI.USAGE_ROSTER__WIDTH_PX, rosterSpace);
}
