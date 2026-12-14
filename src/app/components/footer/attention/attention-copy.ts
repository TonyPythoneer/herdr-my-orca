import { failedCliUpdatesState } from "@/app/stores/usage/bottom-status-bar-state";
import type { CliUpdate } from "@/app/services/system/cli-updates";
import * as AttentionUI from "@/settings/ui-settings/bottom-attention-layout";
import { APP_NAME } from "@/settings/definitions/app";
import { readTheme } from "@/app/runtime/theme-color";

export const FAILED_KEY = failedCliUpdatesState.key;

export const ATTENTION_COPY = {
  clis: "CLIs",
  updates: "Updates",
  versions: "{{installed}} → {{latest}}",
  update: "Update",
  updateAll: "Update all",
  updating: "Updating…",
  queued: "Queued",
  failed: "Failed",
  tryAgain: "Try again",
  manual: "Run in a terminal:",
  copy: "Copy",
  copied: "Command copied",
  copyFailed: "Could not copy the command",
  failedTooltip: "Update failed. Click to see details.",
  app: APP_NAME,
  appReady: "Update ready",
  appReadyVersion: `${APP_NAME} v{{value0}} ready to install`,
  open: "Open",
  updatesOne: "{{count}} update",
  updatesMany: "{{count}} updates",
  updatesNeedAttentionOne: "{{count}} update needs attention",
  updatesNeedAttentionMany: "{{count}} updates need attention",
  updatesWithAttention: "{{updates}}, {{attention}}",
  needsAttentionOne: "{{count}} needs attention",
  needsAttentionMany: "{{count}} need attention",
  popoverLabel: "Agents and updates",
  dialogTitle: "Update failed",
  failedTitle: "Update failed: {{value0}}",
} as const;
const COPY = ATTENTION_COPY;

export const isManualCommand = (value: string) =>
  /^(?:brew |npm |winget |https?:\/\/|[a-z][\w-]* update)/i.test(value);
export type CliUpdateState = "queued" | "updating" | "failed" | "manual";

export function updateButtonLabel(state: CliUpdateState | undefined): string {
  if (state === "updating") return COPY.updating;
  if (state === "failed") return COPY.tryAgain;
  return COPY.update;
}

export function attentionLabel(count: number, attention: number): string {
  if (attention >= count) {
    return (count === 1 ? COPY.updatesNeedAttentionOne : COPY.updatesNeedAttentionMany).replace(
      "{{count}}",
      String(count),
    );
  }
  const updateText = (count === 1 ? COPY.updatesOne : COPY.updatesMany).replace(
    "{{count}}",
    String(count),
  );
  if (!attention) return updateText;
  const suffix = (attention === 1 ? COPY.needsAttentionOne : COPY.needsAttentionMany).replace(
    "{{count}}",
    String(attention),
  );
  return COPY.updatesWithAttention
    .replace("{{updates}}", updateText)
    .replace("{{attention}}", suffix);
}

export function offerVersionsText(offer: CliUpdate): string {
  return COPY.versions
    .replace("{{installed}}", offer.installed)
    .replace("{{latest}}", offer.latest);
}

export function appReadyDetail(version: string): string {
  return COPY.appReadyVersion.replace("{{value0}}", version);
}

export function failedTitleText(label: string): string {
  return COPY.failedTitle.replace("{{value0}}", label);
}

export function panelContentHeight(offerCount: number, appReady: string): number {
  const padding = AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX;
  const header = AttentionUI.CLI_UPDATES_POPOVER__HEADER_HEIGHT_PX;
  const row = AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX;
  return (
    padding * 2 + (appReady ? row : 0) + (offerCount ? padding * 2 + header + offerCount * row : 0)
  );
}

export function outlineButtonProps() {
  const theme = readTheme();
  return {
    boxHeightPx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_HEIGHT_PX,
    boxPaddingXPx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_PADDING_X_PX,
    boxRadiusPx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_RADIUS_PX,
    boxFontSizePx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_TEXT_SIZE_PX,
    boxBackground: theme.background,
    boxBorderColor: theme.border,
    boxHoverBackground: theme.hover,
    boxColor: theme.foreground,
  };
}
