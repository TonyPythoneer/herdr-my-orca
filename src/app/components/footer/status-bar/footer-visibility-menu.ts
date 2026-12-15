import type { Point } from "gpui-kit";
import { openOverlay } from "@/app/apis/native/herdr/core-routing";
import { MOD__BOTTOM_STATUS_BAR_ID } from "@/settings/definitions/mod-ids";
import { footerPopoverPosition } from "@/app/components/footer/status-bar/footer-popover-placement";
import { usageProviderLabel } from "@/app/services/usage/usage-sources";

declare const window: { viewport_size(): { width: number; height: number } };

export const providerName = (provider: string): string => {
  if (["claude", "anthropic"].includes(provider)) return "Claude";
  if (["codex", "openai"].includes(provider)) return "Codex";
  return usageProviderLabel(provider);
};

export function openVisibilityMenu(at: Point): void {
  const size = { width: 224, height: 316 };
  const position = footerPopoverPosition(
    { position: at },
    {
      side: "top",
      align: "start",
      offset: 8,
      size,
      collisionPadding: { top: 8, right: 8, bottom: 32, left: 8 },
    },
    window.viewport_size(),
  );
  openOverlay({
    mod: MOD__BOTTOM_STATUS_BAR_ID,
    kind: "popup",
    key: "visibility-menu",
    ...size,
    at: position,
    props: { route: "visibility-menu", at },
  });
}
