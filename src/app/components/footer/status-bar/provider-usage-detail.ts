import type { Color } from "gpui-kit";
import { closeOverlay, props } from "herdr";
import { openOverlay, run } from "@/app/apis/native/herdr/core-routing";
import {
  codexResetSyncState,
  skipCodexResetConfirmState,
  usageDisplayState,
  usageSnapshotState,
  usageVisibilityState,
} from "@/app/stores/usage/bottom-status-bar-state";
import { MOD__BOTTOM_STATUS_BAR_ID } from "@/settings/definitions/mod-ids";
import * as UI from "@/settings/ui-settings/provider-usage-detail-layout";
import { redeemAndSyncCodexUsage } from "@/app/components/footer/status-bar/codex-reset-sync";
import { readCodexResetOffer, type CodexResetOffer } from "@/app/apis/agents/codex-usage";
import { formatResetDuration } from "@/app/models/usage";
import { formatWindowLabel, type UsageBucket, type UsageReading } from "@/app/stores/usage/usage";
import type { Cx } from "@/app/apis/native/herdr/follow-terminal";
import { readTheme } from "@/app/runtime/theme-color";

export const PROVIDER_USAGE_DETAIL_COPY = {
  systemDefault: "System default",
  updatedPrefix: "Updated",
  justNow: "just now",
  minutesAgo: "m ago",
  hoursAgo: "h ago",
  notYetUpdated: "Not yet updated",
  displayUsed: "Used ⇅",
  displayLeft: "Left ⇅",
  showUsed: "Show used usage",
  showRemaining: "Show remaining usage",
  weekly: "Weekly",
  monthly: "Monthly",
  session: "Session",
  resetting: "resets in",
  resetsNow: "resets now",
  usageCredits: "Usage credits",
  credits: "Credits",
  available: "available",
  unlimited: "Unlimited",
  limit: "Limit",
  balance: "Balance",
  used: "used",
  leftPercent: "left",
  resetsAvailable: "rate-limit resets available",
  resetsAvailableOne: "rate-limit reset available",
  nextExpires: "Next expires in",
  expires: "Expires in",
  nextExpiresNow: "Next expires now",
  expiresNow: "Expires now",
  resetNow: "Reset now",
  usingReset: "Using reset…",
  resetTitle: "Reset Codex limits?",
  resetDescription:
    "This uses one Codex rate-limit reset credit for the active account and resets any eligible usage windows immediately.",
  dontAskAgain: "Don't ask again",
  cancel: "Cancel",
  refreshFailed: "Refresh failed",
  refreshCached: "Refresh failed — showing cached data",
  unavailable: "Unavailable",
  noData: "No data available",
} as const;

export type DetailProps = { route?: string; provider?: string; offerId?: string };
type LiveReset = {
  offer: CodexResetOffer | null;
  busy: boolean;
  message: string;
};
export const liveReset: LiveReset = {
  offer: null,
  busy: false,
  message: "",
};

export const hostDetailProps = (): DetailProps => (props() as DetailProps | null) ?? {};

export const currentOverlay = (): string =>
  String((props() as { overlay?: string } | null)?.overlay ?? "");

const readings = (): UsageReading[] => {
  return usageSnapshotState.get() ?? [];
};

function visible(reading: UsageReading): boolean {
  const choices = usageVisibilityState.get();
  return choices[reading.provider] !== false;
}

export function readReading(provider: string): UsageReading | null {
  return readings().find((item) => item.provider === provider && visible(item)) ?? null;
}

export function updateCodexReading(changes: Partial<UsageReading>): void {
  const current = readings();
  usageSnapshotState.set(
    current.map((item) => (item.provider === "codex" ? { ...item, ...changes } : item)),
  );
}

export function updatedLabel(updatedAt: string | null | undefined): string {
  if (!updatedAt) return PROVIDER_USAGE_DETAIL_COPY.notYetUpdated;
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(updatedAt)) / 60_000));
  if (minutes === 0)
    return `${PROVIDER_USAGE_DETAIL_COPY.updatedPrefix} ${PROVIDER_USAGE_DETAIL_COPY.justNow}`;
  if (minutes < 60)
    return `${PROVIDER_USAGE_DETAIL_COPY.updatedPrefix} ${minutes}${PROVIDER_USAGE_DETAIL_COPY.minutesAgo}`;
  return `${PROVIDER_USAGE_DETAIL_COPY.updatedPrefix} ${Math.floor(minutes / 60)}${PROVIDER_USAGE_DETAIL_COPY.hoursAgo}`;
}

export function healthColor(usedPercent: number, dark: boolean): Color {
  if (usedPercent >= 90) return "#ef4444";
  if (usedPercent >= 80) return dark ? "#eab308" : "#ca8a04";
  return dark ? "#10b981" : "#059669";
}

export function darkTheme(color: string | undefined): boolean {
  if (!color) return false;
  const values = color.match(/[\da-f]{2}/gi)?.map((part) => Number.parseInt(part, 16)) ?? [];
  return (
    values.length >= 3 && (values[0]! * 299 + values[1]! * 587 + values[2]! * 114) / 1000 < 128
  );
}

export function windowLabel(bucket: UsageBucket): string {
  if (bucket.kind === "session")
    return bucket.windowMinutes > 0 ? "5h" : PROVIDER_USAGE_DETAIL_COPY.session;
  if (bucket.kind === "weekly") return PROVIDER_USAGE_DETAIL_COPY.weekly;
  if (bucket.kind === "monthly") return PROVIDER_USAGE_DETAIL_COPY.monthly;
  if (bucket.windowMinutes === 300) return "5h";
  if (bucket.windowMinutes === 10080) return PROVIDER_USAGE_DETAIL_COPY.weekly;
  if (bucket.windowMinutes > 0) return formatWindowLabel(bucket.windowMinutes);
  return bucket.label || bucket.name || PROVIDER_USAGE_DETAIL_COPY.session;
}

export function windowReset(resetAt: string | number | null | undefined): string {
  const duration = formatResetDuration(resetAt);
  if (!duration) return "";
  return duration === "now"
    ? PROVIDER_USAGE_DETAIL_COPY.resetsNow
    : `${PROVIDER_USAGE_DETAIL_COPY.resetting} ${duration}`;
}

export function percent(used: number, remaining: boolean): number {
  return Math.round(remaining ? 100 - used : used);
}

export function currency(value: number, code: string): string {
  if (!globalThis.Intl?.NumberFormat || !/^[A-Z]{3}$/i.test(code)) {
    let prefix = `${code} `;
    if (code === "AUD") prefix = "A$";
    if (code === "USD") prefix = "$";
    return `${value < 0 ? "-" : ""}${prefix}${Math.abs(value).toFixed(2)}`;
  }
  const formatted = new Intl.NumberFormat("en-AU", { style: "currency", currency: code }).format(
    value,
  );
  return code === "AUD" ? formatted.replace(/^\$/, "A$") : formatted;
}

export function extraUsageLabel(provider: string): string {
  return provider === "codex"
    ? PROVIDER_USAGE_DETAIL_COPY.credits
    : PROVIDER_USAGE_DETAIL_COPY.usageCredits;
}

export function extraUsageTone(used: number, dark: boolean): Color {
  if (used >= 90) return "#ef4444";
  if (used >= 80) return dark ? "#eab308" : "#ca8a04";
  return readTheme().muted;
}

export function expiryLabel(at: string | null | undefined, count: number): string {
  if (!at) return "";
  const duration = formatResetDuration(at);
  if (duration === "now")
    return count > 1
      ? PROVIDER_USAGE_DETAIL_COPY.nextExpiresNow
      : PROVIDER_USAGE_DETAIL_COPY.expiresNow;
  return `${count > 1 ? PROVIDER_USAGE_DETAIL_COPY.nextExpires : PROVIDER_USAGE_DETAIL_COPY.expires} ${duration}`;
}

export async function openResetConfirmation(
  provider: string,
  reading: UsageReading,
  cx: Cx,
): Promise<void> {
  const offer = liveReset.offer ?? (await readCodexResetOffer());
  if (!offer) return;
  liveReset.offer = offer;
  if (skipCodexResetConfirmState.get() === true) {
    void redeem(cx, offer, reading);
  } else {
    openOverlay({
      mod: MOD__BOTTOM_STATUS_BAR_ID,
      kind: "dialog",
      modal: true,
      key: "codex-reset-confirm",
      width: UI.PROVIDER_USAGE_DETAIL__RESET_DIALOG_WIDTH_PX,
      height: UI.PROVIDER_USAGE_DETAIL__RESET_DIALOG_HEIGHT_PX,
      props: {
        route: "codex-reset-confirm",
        provider,
        offerId: offer.offerId ?? "",
      },
    });
  }
  cx.notify();
}

export async function redeem(
  cx: Cx,
  offer: CodexResetOffer,
  previous: UsageReading,
): Promise<void> {
  if (liveReset.busy) return;
  liveReset.busy = true;
  liveReset.message = "";
  cx.notify();
  try {
    const result = await redeemAndSyncCodexUsage(offer, previous, (ms) => cx.sleep(ms));
    liveReset.message = result.message;
    if (result.reading) {
      codexResetSyncState.set({ ...result.reading, detail: true });
      updateCodexReading(result.reading);
      run(`${MOD__BOTTOM_STATUS_BAR_ID}.sync-codex-reset`);
    }
    liveReset.offer = await readCodexResetOffer();
    updateCodexReading({
      resetCreditCount: liveReset.offer?.count ?? 0,
      resetCreditNextExpiry: liveReset.offer?.nextExpiresAt ?? null,
    });
  } finally {
    liveReset.busy = false;
    closeOverlay(currentOverlay());
    run(`${MOD__BOTTOM_STATUS_BAR_ID}.refresh`);
    cx.notify();
  }
}

export function readDetailReading(provider: string): UsageReading | null {
  const input = hostDetailProps();
  return readReading(input.provider || provider);
}

export function panelSize(): { width: number; height: number } {
  const at = (
    globalThis.window as { viewport_size?(): { width: number; height: number } } | undefined
  )?.viewport_size?.() ?? { width: 1280, height: 800 };
  return {
    width: Math.min(UI.PROVIDER_USAGE_DETAIL__WIDTH_PX, at.width - 16),
    height: Math.min(UI.PROVIDER_USAGE_DETAIL__MAX_HEIGHT_PX, at.height - 40),
  };
}

export function usageDisplay(remaining: boolean): string {
  return remaining
    ? PROVIDER_USAGE_DETAIL_COPY.displayLeft
    : PROVIDER_USAGE_DETAIL_COPY.displayUsed;
}

export function activateUsageDisplay(remaining: boolean): void {
  usageDisplayState.set(remaining ? "used" : "left");
}

export function resetCountLabel(count: number): string {
  return `${count} ${count === 1 ? PROVIDER_USAGE_DETAIL_COPY.resetsAvailableOne : PROVIDER_USAGE_DETAIL_COPY.resetsAvailable}`;
}
