import { Button, Checkbox, h_flex, v_flex } from "gpui-base";
import { div, svg, type Color, type NativeElement } from "gpui-kit";
import { closeOverlay, props, setShared, shared, theme } from "herdr";
import { openOverlay, run } from "../../../services/host-roles/core-routing.js";
import {
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY,
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
} from "../../../config/definitions/bottom-status-bar-state.js";
import { MOD__BOTTOM_STATUS_BAR_ID } from "../../../config/definitions/mod-ids.js";
import { PRODUCT_ASSET__REFRESH_CW_SVG } from "../../../config/definitions/product-assets.js";
import {
  PROVIDER_USAGE_DETAIL__PANEL_ID,
  PROVIDER_USAGE_DETAIL__DISPLAY_USED_ID_PREFIX,
  PROVIDER_USAGE_DETAIL__DISPLAY_LEFT_ID_PREFIX,
  PROVIDER_USAGE_DETAIL__RESET_BUTTON_ID,
  PROVIDER_USAGE_DETAIL__CONFIRM_RESET_BUTTON_ID,
  PROVIDER_USAGE_DETAIL__CANCEL_RESET_BUTTON_ID,
  PROVIDER_USAGE_DETAIL__SKIP_RESET_CONFIRM_ID,
  PROVIDER_USAGE_DETAIL__WINDOW_ID_PREFIX,
} from "../../../config/definitions/ui-ids/provider-usage-detail-ids.js";
import * as UI from "../../../config/ui-settings/provider-usage-detail-layout.js";
import * as BottomStatusBarUI from "../../../config/ui-settings/bottom-status-bar-layout.js";
import { redeemAndSyncCodexUsage } from "../../../composables/bottom-status-bar/codex-reset-sync.js";
import { readCodexResetOffer, type CodexResetOffer } from "../../../services/usage/codex-usage.js";
import { formatResetDuration } from "../../../services/usage/reset-duration.js";
import {
  formatWindowLabel,
  type ExtraUsage,
  type UsageBucket,
  type UsageReading,
} from "../../../services/usage/usage.js";
import { usageBucketDetail, usageProviderLabel } from "../../../services/usage/usage-sources.js";
import type { Cx } from "../../../services/worktrees/follow-terminal.js";
import { themeColor } from "../../extensions/theme-color.js";
import { hoverTooltip } from "../../extensions/hover-tooltip.js";
import { DialogButton } from "../../native/dialog-button.js";
import { providerLogoIcon, usageBar } from "./usage-meter.js";
import { USAGE_LINE_COPY } from "./usage-line-states.js";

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

type DetailProps = { route?: string; provider?: string; offerId?: string };
type DetailColors = { foreground: Color; background: Color; dark: boolean };
type LiveReset = {
  offer: CodexResetOffer | null;
  busy: boolean;
  message: string;
};
const liveReset: LiveReset = {
  offer: null,
  busy: false,
  message: "",
};

const currentOverlay = (): string =>
  String((props() as { overlay?: string } | null)?.overlay ?? "");

const readings = (): UsageReading[] => {
  const value = shared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY);
  return Array.isArray(value) ? (value as UsageReading[]) : [];
};

function visible(reading: UsageReading): boolean {
  const choices = (shared(BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY) ?? {}) as Record<
    string,
    boolean
  >;
  return choices[reading.provider] !== false;
}

function readReading(provider: string): UsageReading | null {
  return readings().find((item) => item.provider === provider && visible(item)) ?? null;
}

function updateCodexReading(changes: Partial<UsageReading>): void {
  const current = readings();
  setShared(
    BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
    current.map((item) => (item.provider === "codex" ? { ...item, ...changes } : item)),
  );
}

function updatedLabel(updatedAt: string | null | undefined): string {
  if (!updatedAt) return PROVIDER_USAGE_DETAIL_COPY.notYetUpdated;
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(updatedAt)) / 60_000));
  if (minutes === 0)
    return `${PROVIDER_USAGE_DETAIL_COPY.updatedPrefix} ${PROVIDER_USAGE_DETAIL_COPY.justNow}`;
  if (minutes < 60)
    return `${PROVIDER_USAGE_DETAIL_COPY.updatedPrefix} ${minutes}${PROVIDER_USAGE_DETAIL_COPY.minutesAgo}`;
  return `${PROVIDER_USAGE_DETAIL_COPY.updatedPrefix} ${Math.floor(minutes / 60)}${PROVIDER_USAGE_DETAIL_COPY.hoursAgo}`;
}

function healthColor(usedPercent: number, dark: boolean): Color {
  if (usedPercent >= 90) return "#ef4444";
  if (usedPercent >= 80) return dark ? "#eab308" : "#ca8a04";
  return dark ? "#10b981" : "#059669";
}

function darkTheme(color: string | undefined): boolean {
  if (!color) return false;
  const values = color.match(/[\da-f]{2}/gi)?.map((part) => Number.parseInt(part, 16)) ?? [];
  return (
    values.length >= 3 && (values[0]! * 299 + values[1]! * 587 + values[2]! * 114) / 1000 < 128
  );
}

function windowLabel(bucket: UsageBucket): string {
  if (bucket.kind === "session")
    return bucket.windowMinutes > 0 ? "5h" : PROVIDER_USAGE_DETAIL_COPY.session;
  if (bucket.kind === "weekly") return PROVIDER_USAGE_DETAIL_COPY.weekly;
  if (bucket.kind === "monthly") return PROVIDER_USAGE_DETAIL_COPY.monthly;
  if (bucket.windowMinutes === 300) return "5h";
  if (bucket.windowMinutes === 10080) return PROVIDER_USAGE_DETAIL_COPY.weekly;
  if (bucket.windowMinutes > 0) return formatWindowLabel(bucket.windowMinutes);
  return bucket.label || bucket.name || PROVIDER_USAGE_DETAIL_COPY.session;
}

function windowReset(resetAt: string | number | null | undefined): string {
  const duration = formatResetDuration(resetAt);
  if (!duration) return "";
  return duration === "now"
    ? PROVIDER_USAGE_DETAIL_COPY.resetsNow
    : `${PROVIDER_USAGE_DETAIL_COPY.resetting} ${duration}`;
}

function percent(used: number, remaining: boolean): number {
  return Math.round(remaining ? 100 - used : used);
}

function windowMetric(
  provider: string,
  bucket: UsageBucket,
  index: number,
  remaining: boolean,
  colors: { foreground: Color; background: Color; dark: boolean },
): NativeElement {
  const reset = windowReset(bucket.resetTime);
  const label = windowLabel(bucket);
  const stable =
    bucket.id ||
    `${bucket.kind ?? bucket.windowMinutes}-${bucket.group ?? ""}-${bucket.name ?? bucket.label ?? index}`;
  return v_flex()
    .id(`${PROVIDER_USAGE_DETAIL__WINDOW_ID_PREFIX}${provider}-${stable}`)
    .w_full()
    .gap(UI.PROVIDER_USAGE_DETAIL__WINDOW_GAP_PX)
    .child(
      h_flex()
        .items_baseline()
        .justify_between()
        .gap(8)
        .child(
          h_flex()
            .min_w(0)
            .items_baseline()
            .gap(4)
            .child(div().font_semibold().child(label))
            .when(reset !== "", (el) =>
              el.child(
                div()
                  .text_color(colors.foreground)
                  .opacity(UI.PROVIDER_USAGE_DETAIL__MUTED_OPACITY)
                  .child(` · ${reset}`),
              ),
            ),
        )
        .child(
          div()
            .flex_none()
            .font_semibold()
            .child(`${percent(bucket.usedPercent, remaining)}%`),
        ),
    )
    .child(
      usageBar(
        { muted: healthColor(bucket.usedPercent, colors.dark), raised: colors.background },
        percent(bucket.usedPercent, remaining),
        UI.PROVIDER_USAGE_DETAIL__BAR_WIDTH_PX,
        UI.PROVIDER_USAGE_DETAIL__BAR_HEIGHT_PX,
        1,
      ).w_full(),
    )
    .tooltip(usageBucketDetail(bucket));
}

function currency(value: number, code: string): string {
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

function extraUsage(
  reading: UsageReading,
  remaining: boolean,
  colors: DetailColors,
): NativeElement | null {
  const extra = reading.extraUsage as ExtraUsage | null | undefined;
  if (!extra) return null;
  const label = extraUsageLabel(reading.provider);
  if (extra.spent === null || extra.spendLimit === null || extra.spentPercent === null) {
    return extraUsageBalance(extra, label, colors.foreground);
  }
  const used = Math.min(100, Math.max(0, extra.spentPercent));
  const spendTone = extraUsageTone(used, colors.dark);
  const display = percent(used, remaining);
  const usageMeter = v_flex()
    .gap(4)
    .child(div().font_medium().child(label))
    .child(
      usageBar(
        { muted: spendTone, raised: colors.background },
        display,
        UI.PROVIDER_USAGE_DETAIL__BAR_WIDTH_PX,
        UI.PROVIDER_USAGE_DETAIL__BAR_HEIGHT_PX,
        used >= 80 ? 1 : BottomStatusBarUI.USAGE_BAR__FILL_OPACITY,
      ).w_full(),
    )
    .child(
      h_flex()
        .justify_between()
        .text_color(colors.foreground)
        .opacity(UI.PROVIDER_USAGE_DETAIL__MUTED_OPACITY)
        .child(
          `${currency(extra.spent, extra.currencyCode)} / ${currency(extra.spendLimit, extra.currencyCode)}`,
        )
        .child(
          `${display}% ${remaining ? PROVIDER_USAGE_DETAIL_COPY.leftPercent : PROVIDER_USAGE_DETAIL_COPY.used}`,
        ),
    )
    .when(extra.balance !== null, (el) =>
      el.child(
        div()
          .text_color(colors.foreground)
          .opacity(UI.PROVIDER_USAGE_DETAIL__FAINT_OPACITY)
          .child(
            `${PROVIDER_USAGE_DETAIL_COPY.balance} ${currency(extra.balance!, extra.currencyCode)}`,
          ),
      ),
    );
  return usageMeter;
}

function extraUsageLabel(provider: string): string {
  return provider === "codex"
    ? PROVIDER_USAGE_DETAIL_COPY.credits
    : PROVIDER_USAGE_DETAIL_COPY.usageCredits;
}

function extraUsageBalance(extra: ExtraUsage, label: string, foreground: Color): NativeElement {
  const value = extra.balance === null ? null : currency(extra.balance, extra.currencyCode);
  const limit = extra.spendLimit === null ? null : currency(extra.spendLimit, extra.currencyCode);
  return v_flex()
    .gap(4)
    .child(div().font_medium().child(label))
    .when(value !== null, (el) =>
      el.child(
        div().text_color(foreground).child(`${value} ${PROVIDER_USAGE_DETAIL_COPY.available}`),
      ),
    )
    .when(value === null && limit !== null, (el) =>
      el.child(div().text_color(foreground).child(`${PROVIDER_USAGE_DETAIL_COPY.limit} ${limit}`)),
    );
}

function extraUsageTone(used: number, dark: boolean): Color {
  if (used >= 90) return "#ef4444";
  if (used >= 80) return dark ? "#eab308" : "#ca8a04";
  return themeColor(theme().muted);
}

function expiryLabel(at: string | null | undefined, count: number): string {
  if (!at) return "";
  const duration = formatResetDuration(at);
  if (duration === "now")
    return count > 1
      ? PROVIDER_USAGE_DETAIL_COPY.nextExpiresNow
      : PROVIDER_USAGE_DETAIL_COPY.expiresNow;
  return `${count > 1 ? PROVIDER_USAGE_DETAIL_COPY.nextExpires : PROVIDER_USAGE_DETAIL_COPY.expires} ${duration}`;
}

function resetAction(provider: string, reading: UsageReading, colors: DetailColors): NativeElement {
  if (provider !== "codex") return div();
  const count = liveReset.offer?.count ?? reading.resetCreditCount ?? 0;
  const expiry = expiryLabel(
    liveReset.offer?.nextExpiresAt ?? reading.resetCreditNextExpiry,
    count,
  );
  const label = `${count} ${count === 1 ? PROVIDER_USAGE_DETAIL_COPY.resetsAvailableOne : PROVIDER_USAGE_DETAIL_COPY.resetsAvailable}`;
  return h_flex()
    .justify_between()
    .items_center()
    .gap(8)
    .child(
      v_flex()
        .gap(2)
        .text_color(colors.foreground)
        .opacity(UI.PROVIDER_USAGE_DETAIL__MUTED_OPACITY)
        .child(div().text_size(11).child(label))
        .when(expiry !== "", (el) =>
          el.child(
            div().text_size(10).opacity(UI.PROVIDER_USAGE_DETAIL__FAINT_OPACITY).child(expiry),
          ),
        ),
    )
    .when(count > 0, (el) => el.child(resetButton(provider, reading, colors)));
}

function resetButton(provider: string, reading: UsageReading, colors: DetailColors): NativeElement {
  return DialogButton(
    PROVIDER_USAGE_DETAIL__RESET_BUTTON_ID,
    liveReset.busy ? PROVIDER_USAGE_DETAIL_COPY.usingReset : PROVIDER_USAGE_DETAIL_COPY.resetNow,
    {
      t: { foreground: colors.foreground },
      size: 12,
      py: 2,
      px: 8,
      rounded: 6,
      border: themeColor(theme().border),
      icon: liveReset.busy ? svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(14).spin(1000) : null,
      disabled: liveReset.busy,
      onActivate: (_event, cx) => {
        cx.spawn(async () => openResetConfirmation(provider, reading, cx));
      },
    },
  );
}

async function openResetConfirmation(
  provider: string,
  reading: UsageReading,
  cx: Cx,
): Promise<void> {
  const offer = liveReset.offer ?? (await readCodexResetOffer());
  if (!offer) return;
  liveReset.offer = offer;
  if (shared(BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY) === true) {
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

async function redeem(cx: Cx, offer: CodexResetOffer, previous: UsageReading): Promise<void> {
  if (liveReset.busy) return;
  liveReset.busy = true;
  liveReset.message = "";
  cx.notify();
  try {
    const result = await redeemAndSyncCodexUsage(offer, previous, (ms) => cx.sleep(ms));
    liveReset.message = result.message;
    if (result.reading) {
      setShared(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY, { ...result.reading, detail: true });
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

function confirmation(reading: UsageReading): NativeElement {
  const t = theme();
  const foreground = themeColor(t.foreground);
  const skip = shared(BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY) === true;
  return v_flex()
    .id(PROVIDER_USAGE_DETAIL__PANEL_ID)
    .w(UI.PROVIDER_USAGE_DETAIL__RESET_DIALOG_WIDTH_PX)
    .p(16)
    .gap(12)
    .bg(themeColor(t.popover))
    .text_color(foreground)
    .child(div().font_semibold().text_size(16).child(PROVIDER_USAGE_DETAIL_COPY.resetTitle))
    .child(
      div()
        .text_size(12)
        .text_color(themeColor(t.muted))
        .child(PROVIDER_USAGE_DETAIL_COPY.resetDescription),
    )
    .child(skipResetOption(skip))
    .child(confirmationActions(reading, foreground, t.accent));
}

function skipResetOption(skip: boolean): NativeElement {
  return h_flex()
    .items_center()
    .gap(8)
    .child(
      Checkbox.new(PROVIDER_USAGE_DETAIL__SKIP_RESET_CONFIRM_ID)
        .role("check_box")
        .checked(skip)
        .accessibility_label(PROVIDER_USAGE_DETAIL_COPY.dontAskAgain)
        .on_click((_event, cx) => {
          setShared(BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY, !skip);
          cx.notify();
        }),
    )
    .child(div().text_size(12).child(PROVIDER_USAGE_DETAIL_COPY.dontAskAgain));
}

function confirmationActions(
  reading: UsageReading,
  foreground: Color,
  accent: string,
): NativeElement {
  return h_flex()
    .justify_end()
    .gap(8)
    .child(
      DialogButton(
        PROVIDER_USAGE_DETAIL__CANCEL_RESET_BUTTON_ID,
        PROVIDER_USAGE_DETAIL_COPY.cancel,
        { t: { foreground }, onActivate: () => closeOverlay(currentOverlay()) },
      ),
    )
    .child(
      DialogButton(
        PROVIDER_USAGE_DETAIL__CONFIRM_RESET_BUTTON_ID,
        liveReset.busy
          ? PROVIDER_USAGE_DETAIL_COPY.usingReset
          : PROVIDER_USAGE_DETAIL_COPY.resetNow,
        {
          t: { foreground },
          medium: true,
          bg: themeColor(accent),
          icon: liveReset.busy
            ? svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(14).spin(1000)
            : svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(14),
          disabled: liveReset.busy,
          onActivate: (_event, cx) => {
            if (liveReset.offer) void redeem(cx, liveReset.offer, reading);
          },
        },
      ),
    );
}

function errorBody(reading: UsageReading, muted: Color): NativeElement {
  const hasWindows = reading.buckets.length > 0;
  if (reading.status === "unavailable")
    return div()
      .text_size(12)
      .text_color(muted)
      .child(reading.statusLabel || PROVIDER_USAGE_DETAIL_COPY.unavailable);
  if (reading.status === "error") {
    const label =
      hasWindows || reading.stale
        ? PROVIDER_USAGE_DETAIL_COPY.refreshCached
        : PROVIDER_USAGE_DETAIL_COPY.refreshFailed;
    return hoverTooltip(
      v_flex()
        .gap(2)
        .child(div().font_medium().text_size(11).child(label))
        .child(
          div()
            .text_size(12)
            .text_color(muted)
            .child(reading.statusLabel || reading.label || label),
        ),
      reading.tooltip || reading.label,
      { side: "top", offset: 4 },
    );
  }
  return div().text_size(12).text_color(muted).child(PROVIDER_USAGE_DETAIL_COPY.noData);
}

export function providerUsageDetail(provider: string): NativeElement {
  const input = (props() as DetailProps | null) ?? {};
  const routeProvider = input.provider || provider;
  const reading = readReading(routeProvider);
  if (input.route === "codex-reset-confirm") return reading ? confirmation(reading) : div();
  if (!reading) {
    closeOverlay("provider-detail");
    return div();
  }
  return providerUsagePanel(routeProvider, reading);
}

export function providerUsagePanel(
  provider: string,
  reading: UsageReading,
  panelId = PROVIDER_USAGE_DETAIL__PANEL_ID,
): NativeElement {
  const t = theme();
  const foreground = themeColor(t.foreground);
  const muted = themeColor(t.muted);
  const colors: DetailColors = {
    foreground,
    background: themeColor(t.raised),
    dark: darkTheme(themeColor(t.popover)),
  };
  const remaining = shared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY) === "left";
  const { width, height } = panelSize();
  const updated = updatedLabel(reading.updatedAt);
  const creditCount = reading.resetCreditCount ?? liveReset.offer?.count;
  const hasCreditCount = creditCount !== undefined && creditCount !== null;
  return v_flex()
    .id(panelId)
    .w(width)
    .max_h(height)
    .p(UI.PROVIDER_USAGE_DETAIL__PADDING_PX)
    .gap(UI.PROVIDER_USAGE_DETAIL__SECTION_GAP_PX)
    .overflow_y_scrollbar()
    .bg(themeColor(t.popover))
    .text_color(foreground)
    .font_normal()
    .text_size(UI.PROVIDER_USAGE_DETAIL__BODY_TEXT_SIZE_PX)
    .child(providerHeader(provider, muted, updated))
    .when(hasCreditCount, (el) => el.child(resetCreditCount(creditCount ?? 0, muted)))
    .when(hasCreditCount, (el) => {
      const expiry = expiryLabel(
        liveReset.offer?.nextExpiresAt ?? reading.resetCreditNextExpiry,
        creditCount ?? 0,
      );
      return expiry ? el.child(resetCreditExpiry(expiry, muted)) : el;
    })
    .child(usageSections(provider, reading, remaining, muted, colors).flex_none());
}

function panelSize(): { width: number; height: number } {
  const at = (
    globalThis.window as { viewport_size?(): { width: number; height: number } } | undefined
  )?.viewport_size?.() ?? { width: 1280, height: 800 };
  return {
    width: Math.min(UI.PROVIDER_USAGE_DETAIL__WIDTH_PX, at.width - 16),
    height: Math.min(UI.PROVIDER_USAGE_DETAIL__MAX_HEIGHT_PX, at.height - 40),
  };
}

function usageDisplay(remaining: boolean): string {
  return remaining
    ? PROVIDER_USAGE_DETAIL_COPY.displayLeft
    : PROVIDER_USAGE_DETAIL_COPY.displayUsed;
}

function providerHeader(provider: string, muted: Color, updated: string): NativeElement {
  return h_flex()
    .items_center()
    .gap(8)
    .child(providerLogoIcon({ muted }, provider, UI.PROVIDER_USAGE_DETAIL__ICON_SIZE_PX))
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .font_medium()
        .text_size(14)
        .child(provider === "claude" ? USAGE_LINE_COPY.claude : usageProviderLabel(provider)),
    )
    .child(div().text_size(11).text_color(muted).child(updated));
}

function resetCreditCount(count: number, muted: Color): NativeElement {
  const label =
    count === 1
      ? PROVIDER_USAGE_DETAIL_COPY.resetsAvailableOne
      : PROVIDER_USAGE_DETAIL_COPY.resetsAvailable;
  return div().text_size(11).text_color(muted).child(`${count} ${label}`);
}

function resetCreditExpiry(expiry: string, muted: Color): NativeElement {
  return div().text_size(10).text_color(muted).child(expiry);
}

function usageSections(
  provider: string,
  reading: UsageReading,
  remaining: boolean,
  muted: Color,
  colors: DetailColors,
): NativeElement {
  return v_flex()
    .gap(UI.PROVIDER_USAGE_DETAIL__CARD_SECTION_GAP_PX)
    .p(UI.PROVIDER_USAGE_DETAIL__CARD_PADDING_PX)
    .rounded_md()
    .border_1()
    .border_color(themeColor(theme().border))
    .child(accountLine(provider, remaining))
    .when(reading.status === "error", (el) => el.child(errorBody(reading, muted)))
    .when(reading.status === "unavailable" || reading.buckets.length === 0, (el) =>
      el.child(errorBody(reading, muted)),
    )
    .when(reading.buckets.length > 0 && reading.status !== "unavailable", (el) =>
      el.children(
        reading.buckets.map((bucket, index) =>
          windowMetric(provider, bucket, index, remaining, colors),
        ),
      ),
    )
    .when(reading.status === "ok", (el) => {
      const extra = extraUsage(reading, remaining, colors);
      return extra ? el.child(extra) : el;
    })
    .when(provider === "codex" && reading.status === "ok", (el) =>
      el.child(resetAction(provider, reading, colors)),
    );
}

function accountLine(provider: string, remaining: boolean): NativeElement {
  const display = usageDisplay(remaining);
  const activate = (cx: Cx) => {
    setShared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY, remaining ? "used" : "left");
    cx.notify();
  };
  return h_flex()
    .min_h(UI.PROVIDER_USAGE_DETAIL__ACCOUNT_LINE_MIN_HEIGHT_PX)
    .items_center()
    .justify_between()
    .gap(8)
    .child(
      div()
        .min_w(0)
        .font_medium()
        .text_size(14)
        .truncate()
        .child(PROVIDER_USAGE_DETAIL_COPY.systemDefault),
    )
    .child(
      Button.new(
        `${remaining ? PROVIDER_USAGE_DETAIL__DISPLAY_LEFT_ID_PREFIX : PROVIDER_USAGE_DETAIL__DISPLAY_USED_ID_PREFIX}${provider}`,
      )
        .role("menu_item")
        .accessibility_label(
          remaining
            ? PROVIDER_USAGE_DETAIL_COPY.showUsed
            : PROVIDER_USAGE_DETAIL_COPY.showRemaining,
        )
        .cursor_pointer()
        .flex_none()
        .text_size(12)
        .on_click((_event, cx) => activate(cx))
        .on_key_down((event, cx) => {
          if (event.key === "enter" || event.key === "space") activate(cx);
        })
        .child(display),
    );
}
