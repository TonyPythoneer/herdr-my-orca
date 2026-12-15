import * as AttentionUI from "@/settings/ui-settings/bottom-attention-layout";
import { APP_NAME } from "@/settings/definitions/app";
import { readTheme } from "@/app/runtime/theme-color";

export const ATTENTION_COPY = {
  updates: "Updates",
  app: APP_NAME,
  appReady: "Update ready",
  appReadyVersion: `${APP_NAME} v{{value0}} ready to install`,
  open: "Open",
  updatesOne: "{{count}} update",
  updatesMany: "{{count}} updates",
  popoverLabel: "Updates",
} as const;
const COPY = ATTENTION_COPY;

export function attentionLabel(count: number): string {
  return (count === 1 ? COPY.updatesOne : COPY.updatesMany).replace("{{count}}", String(count));
}

export function appReadyDetail(version: string): string {
  return COPY.appReadyVersion.replace("{{value0}}", version);
}

export function panelContentHeight(appReady: string): number {
  const padding = AttentionUI.ATTENTION_POPOVER__PADDING_PX;
  const row = AttentionUI.ATTENTION_POPOVER__ROW_HEIGHT_PX;
  return padding * 2 + (appReady ? row : 0);
}

export function outlineButtonProps() {
  const theme = readTheme();
  return {
    boxHeightPx: AttentionUI.ATTENTION_POPOVER__BUTTON_HEIGHT_PX,
    boxPaddingXPx: AttentionUI.ATTENTION_POPOVER__BUTTON_PADDING_X_PX,
    boxRadiusPx: AttentionUI.ATTENTION_POPOVER__BUTTON_RADIUS_PX,
    boxBorderColor: theme.border,
    boxHoverBackground: theme.hover,
    boxColor: theme.foreground,
  };
}
