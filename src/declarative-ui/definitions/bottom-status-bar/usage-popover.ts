import {
  BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
} from "../../../config/definitions/bottom-status-bar-state.js";
import { providerLogoIcon, usageBar } from "./usage-meter.js";
import {
  PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_RIGHT_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
} from "../../../config/definitions/product-assets.js";
import { Button, h_flex, v_flex } from "gpui-base";
import { div, svg, type NativeElement } from "gpui-kit";
import { closeOverlay, openOverlay, props, setShared, settings, shared, theme } from "herdr";
import {
  USAGE_ROSTER__POPOVER_ID,
  USAGE_ROSTER__LIST_ID,
  USAGE_ROSTER__DETAIL_MEASUREMENT_ID_PREFIX,
  USAGE_ROSTER__DETAIL_MEASUREMENT_PANEL_ID_PREFIX,
  USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX,
  USAGE_ROSTER__PROVIDER_DETAIL_TRIGGER_ID_PREFIX,
  USAGE_ROSTER__REFRESH_BUTTON_ID,
  USAGE_ROSTER__DISPLAY_USED_ID,
  USAGE_ROSTER__DISPLAY_LEFT_ID,
  USAGE_ROSTER__DENSITY_DETAILED_ID,
  USAGE_ROSTER__DENSITY_COMPACT_ID,
} from "../../../config/definitions/ui-ids/usage-roster-ids.js";
import {
  BOTTOM_STATUS_BAR__HEIGHT_PX,
  USAGE_POPOVER__GAP_PX,
  USAGE_POPOVER__MARGIN_PX,
  PROVIDER_LOGO_ICON__SIZE_PX,
} from "../../../config/ui-settings/bottom-status-bar-layout.js";
import { MOD__BOTTOM_STATUS_BAR_ID } from "../../../config/definitions/mod-ids.js";
import { PROVIDER_USAGE_DETAIL__WIDTH_PX } from "../../../config/ui-settings/provider-usage-detail-layout.js";
import * as RosterUI from "../../../config/ui-settings/usage-roster-layout.js";
import {
  USAGE__PROVIDER_AGENT_KEYS,
  USAGE__AGENT_SWITCH_POLL_INTERVAL_MS,
} from "../../../config/system-settings/usage-policy.js";
import { isAgentEnabled } from "../../../composables/bottom-status-bar/agent-switches.js";
import { openAgentSettings } from "../../../composables/bottom-status-bar/open-agent-settings.js";
import { ResetCountdownClock } from "../../../composables/bottom-status-bar/reset-countdown-clock.js";
import { formatResetDuration } from "../../../services/usage/reset-duration.js";
import { usageBucketDetail, usageProviderLabel } from "../../../services/usage/usage-sources.js";
import type { UsageBucket, UsageReading, UsageRowState } from "../../../services/usage/usage.js";
import type { Cx } from "../../../services/worktrees/follow-terminal.js";
import { themeColor } from "../../extensions/theme-color.js";
import { USAGE_LINE_COPY } from "./usage-line-states.js";
import { USAGE_ROSTER_COPY as copy } from "./usage-roster-copy.js";
import { providerUsageDetail, providerUsagePanel } from "./provider-usage-detail.js";

const SIGNED_OUT =
  /not signed in|not logged in|logged out|authentication required|sign in required|log in required|please sign in|please log in|please reauthenticate/i;
const ROW_STATE_LABEL: Partial<Record<UsageRowState, string>> = {
  loading: copy.loading,
  unavailable: copy.unavailable,
  empty: copy.notChecked,
};

type WindowSize = { width: number; height: number };
type RosterBounds = WindowSize & { x: number; y: number };
type DetailPosition = { x: number; bottom: number; width: number; maxHeight: number };
type DetailOverlay = { id: string; provider: string };
type RefreshAction = { active: boolean; request(cx: Cx): void };

function viewportSize(): WindowSize {
  return (
    (globalThis.window as { viewport_size?(): WindowSize } | undefined)?.viewport_size?.() ?? {
      width: 1280,
      height: 800,
    }
  );
}

function rosterWidth(viewportWidth: number): number {
  const available = Math.max(1, viewportWidth - 2 * USAGE_POPOVER__MARGIN_PX);
  const sideBySide = available >= 2 * RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
  const reserved = RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX + 2 * USAGE_POPOVER__MARGIN_PX;
  const rosterSpace = sideBySide
    ? Math.max(Math.floor(available / 2), available - reserved)
    : available;
  return Math.min(RosterUI.USAGE_ROSTER__WIDTH_PX, rosterSpace);
}

export class UsagePopover {
  private active = true;
  private rosterBounds: RosterBounds | null = null;
  private detailOverlayId: string | null = null;
  private measurementWidth: number | null = null;
  private readonly detailSizes = new Map<string, WindowSize>();
  private pendingDetail: { provider: string; position: DetailPosition } | null = null;

  private readonly countdown = new ResetCountdownClock();

  constructor(
    private overlay: string,
    private route: "usage-roster" | "provider-detail" | "codex-reset-confirm" = "usage-roster",
    private dismiss: (cx: Cx) => void = () => closeOverlay(overlay),
  ) {}

  private get readings(): UsageReading[] {
    const value = shared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY);
    return Array.isArray(value) ? (value as UsageReading[]) : [];
  }

  close(): void {
    this.active = false;
    this.countdown.stop();
    if (this.route === "provider-detail" && this.detailOverlay()?.id === this.overlay) {
      setShared(BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY, null);
    }
    this.closeDetail();
  }

  loadCredits(cx: Cx): void {
    this.countdown.start(
      cx,
      () => this.visibleReadings().flatMap((r) => r.buckets.map((b) => b.resetTime)),
      () => cx.notify(),
    );
    let previous = this.readings;
    cx.spawn(async (jobCx) => {
      while (this.active) {
        await jobCx.sleep(USAGE__AGENT_SWITCH_POLL_INTERVAL_MS);
        if (!this.active) return;
        const current = this.readings;
        if (current !== previous) {
          previous = current;
          jobCx.notify();
        }
      }
    });
  }

  private segments(
    selected: string,
    options: Array<[id: string, label: string, tooltip: string, value: string]>,
    stateKey: string,
  ): NativeElement {
    const t = theme();
    const choose = (value: string, cx: Cx) => {
      if (value === selected) return;
      setShared(stateKey, value);
      cx.notify();
    };
    return h_flex()
      .w_full()
      .children(
        options.map(([id, label, tooltip, value]) =>
          Button.new(id)
            .w("50%")
            .min_w(0)
            .h(RosterUI.USAGE_ROSTER__SEGMENT_HEIGHT_PX)
            .rounded(RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX)
            .role("radio_button")
            .checked(selected === value)
            .accessibility_label(label)
            .tooltip(tooltip)
            .flex()
            .items_center()
            .justify_center()
            .font_medium()
            .text_size(12)
            .text_color(themeColor(selected === value ? t.foreground : t.muted))
            .when(selected === value, (el) => el.bg(themeColor(t.selected ?? t.hover)))
            .hover((style) => style.text_color(themeColor(t.foreground)))
            .cursor_pointer()
            .on_click((_event, cx) => choose(value, cx))
            .on_key_down((event, cx) => {
              const values = options.map((option) => option[3]);
              switch (event.key) {
                case "home":
                  choose(values[0], cx);
                  break;
                case "end":
                  choose(values[values.length - 1], cx);
                  break;
                case "arrowleft":
                case "arrowright":
                case "arrowup":
                case "arrowdown":
                  choose(values.find((candidate) => candidate !== selected) ?? selected, cx);
                  break;
              }
            })
            .child(div().child(label)),
        ),
      );
  }

  private primary(bucket: UsageBucket): boolean {
    const scoped = `${bucket.group ?? ""} ${bucket.name ?? ""} ${bucket.label ?? ""} ${bucket.window ?? ""}`;
    return (
      !/fable|model|mcp/i.test(scoped) &&
      (bucket.kind === "session" ||
        bucket.kind === "weekly" ||
        bucket.kind === "monthly" ||
        bucket.windowMinutes > 0)
    );
  }

  private rowState(reading: UsageReading): { label: string; signIn: boolean } | null {
    if (reading.rowState === "usage" || reading.buckets.length > 0) return null;
    const text = reading.statusLabel || reading.label || reading.text || "";
    const signIn =
      reading.rowState === "sign-in" ||
      reading.recovery === "missing-credentials" ||
      SIGNED_OUT.test(text);
    const label =
      reading.statusLabel ||
      (reading.rowState && ROW_STATE_LABEL[reading.rowState]) ||
      text ||
      copy.usageUnavailable;
    return { label, signIn };
  }

  private settingsAgent(provider: string): string | undefined {
    const agents = USAGE__PROVIDER_AGENT_KEYS[provider] ?? ["omp"];
    return (
      agents.find((agent) => isAgentEnabled(agent)) ?? (agents.includes("omp") ? "omp" : agents[0])
    );
  }

  private resetCaption(buckets: UsageBucket[]): {
    text: string;
    at: string | number | null | undefined;
  } {
    const now = Date.now();
    const resets = buckets.map((bucket) => Date.parse(bucket.resetTime ?? ""));
    const pending = resets.filter((at) => at > now);
    const at = pending.length ? Math.min(...pending) : resets.find(Number.isFinite);
    if (at === undefined) return { text: "", at: null };
    const duration = formatResetDuration(at);
    return { text: duration === "now" ? copy.resetsNow : `${copy.resetting} ${duration}`, at };
  }

  private metric(bucket: UsageBucket, remaining: boolean): NativeElement {
    const t = theme();
    const percent = remaining ? 100 - bucket.usedPercent : bucket.usedPercent;
    const label = bucket.label || bucket.name || bucket.group || copy.usage;
    return h_flex()
      .items_center()
      .gap(RosterUI.USAGE_ROSTER__METRIC_GAP_PX)
      .child(
        div()
          .text_color(themeColor(t.muted))
          .text_size(RosterUI.USAGE_ROSTER__METRIC_LABEL_SIZE_PX)
          .child(label),
      )
      .child(
        usageBar(
          { muted: themeColor(t.muted), raised: themeColor(t.raised) },
          percent,
          RosterUI.USAGE_ROSTER__METRIC_WIDTH_PX,
          RosterUI.USAGE_ROSTER__METRIC_HEIGHT_PX,
        ),
      )
      .child(
        div()
          .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
          .child(`${Math.round(percent)}%`),
      )
      .tooltip(usageBucketDetail(bucket));
  }

  private row(reading: UsageReading, width: number): NativeElement {
    const raw = theme();
    const name =
      reading.provider === "claude" ? USAGE_LINE_COPY.claude : usageProviderLabel(reading.provider);
    const remaining = shared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY) === "left";
    const compact = shared(BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY) === "compact";
    const primary = reading.buckets.filter((bucket) => this.primary(bucket));
    const scoped = reading.buckets.filter((bucket) => !this.primary(bucket));
    const headline = [...primary].sort((a, b) => b.usedPercent - a.usedPercent)[0];
    const state = this.rowState(reading);
    const plan = reading.planLabel ? ` · ${reading.planLabel}` : "";
    const reset = this.resetCaption(compact && headline ? [headline] : reading.buckets);
    const topScoped = [...scoped].sort((a, b) => b.usedPercent - a.usedPercent)[0];

    const urgentScoped =
      headline &&
      headline.usedPercent < RosterUI.USAGE_ROSTER__URGENT_PERCENT &&
      topScoped &&
      topScoped.usedPercent >= RosterUI.USAGE_ROSTER__URGENT_PERCENT
        ? topScoped
        : undefined;
    const shown = (used: number): number => Math.round(remaining ? 100 - used : used);
    const scopedLabel = (bucket: UsageBucket): string => bucket.label || bucket.name || copy.usage;
    const caption = (text: string): NativeElement =>
      div()
        .flex_none()
        .font_normal()
        .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
        .text_color(themeColor(raw.muted))
        .child(text);

    const compactSummary: NativeElement[] = state
      ? []
      : headline
        ? [
            ...(urgentScoped
              ? [caption(`${scopedLabel(urgentScoped)} ${shown(urgentScoped.usedPercent)}%`)]
              : []),
            usageBar(
              { muted: themeColor(raw.muted), raised: themeColor(raw.raised) },
              shown(headline.usedPercent),
              RosterUI.USAGE_ROSTER__COMPACT_METRIC_WIDTH_PX,
              RosterUI.USAGE_ROSTER__METRIC_HEIGHT_PX,
            ),
            div()
              .w(RosterUI.USAGE_ROSTER__COMPACT_VALUE_WIDTH_PX)
              .text_right()
              .font_medium()
              .text_size(12)
              .child(`${shown(headline.usedPercent)}%`),
          ]
        : topScoped
          ? [
              h_flex()
                .flex_none()
                .items_center()
                .gap(4)
                .font_medium()
                .text_size(12)
                .child(caption(scopedLabel(topScoped)))
                .child(`${shown(topScoped.usedPercent)}%`),
            ]
          : [caption(copy.notChecked)];
    const narrow = width < RosterUI.USAGE_ROSTER__COMPACT_RESET_MIN_WIDTH_PX;
    const frame = div()
      .size(RosterUI.USAGE_ROSTER__PROVIDER_ICON_FRAME_PX)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(RosterUI.USAGE_ROSTER__PROVIDER_FRAME_RADIUS_PX)
      .bg(themeColor(raw.raised))
      .border_1()
      .border_color(themeColor(raw.border))
      .child(
        providerLogoIcon(
          { muted: themeColor(raw.muted) },
          reading.provider,
          PROVIDER_LOGO_ICON__SIZE_PX,
        ),
      );
    const title = h_flex()
      .items_center()
      .min_w(0)
      .gap(RosterUI.USAGE_ROSTER__METRIC_GAP_PX)
      .child(div().font_medium().text_size(RosterUI.USAGE_ROSTER__TITLE_SIZE_PX).child(name))
      .when(plan !== "", (el) =>
        el.child(
          div()
            .text_size(RosterUI.USAGE_ROSTER__TITLE_SIZE_PX)
            .text_color(themeColor(raw.muted))
            .child(plan),
        ),
      )
      .when(!compact && !narrow && reset.text !== "", (el) =>
        el.child(
          div()
            .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
            .text_color(themeColor(raw.muted))
            .child(reset.text),
        ),
      );
    const signIn = state?.signIn
      ? div()
          .px(10)
          .py(2)
          .rounded(RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX)
          .border_1()
          .border_color(themeColor(raw.border))
          .bg(themeColor(raw.raised))
          .text_size(12)
          .child(copy.signIn)
      : div();
    const summary = compact
      ? h_flex()
          .flex_1()
          .justify_end()
          .items_center()
          .gap(RosterUI.USAGE_ROSTER__METRIC_GAP_PX)
          .when(!narrow && reset.text !== "" && !urgentScoped, (el) =>
            el.child(
              div()
                .accessibility_label(
                  `${copy.resetAccessible} ${formatResetDuration(reset.at, Date.now(), true)}`,
                )
                .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
                .text_color(themeColor(raw.muted))
                .child(formatResetDuration(reset.at, Date.now(), true)),
            ),
          )
          .children(compactSummary)
      : div();
    const details = state
      ? h_flex()
          .pl(RosterUI.USAGE_ROSTER__DETAILS_INSET_PX)
          .gap(RosterUI.USAGE_ROSTER__METRIC_GAP_PX)
          .child(
            div()
              .flex_1()
              .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
              .text_color(themeColor(raw.muted))
              .child(state.label),
          )
      : compact
        ? div()
        : h_flex()
            .flex_wrap()
            .pl(RosterUI.USAGE_ROSTER__DETAILS_INSET_PX)
            .gap_x(RosterUI.USAGE_ROSTER__PROVIDER_GAP_PX)
            .gap_y(RosterUI.USAGE_ROSTER__DETAILS_ROW_GAP_PX)
            .children(reading.buckets.map((bucket) => this.metric(bucket, remaining)));
    const rowId = `${USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX}${reading.provider}`;
    const activate = (cx: Cx) => {
      if (state?.signIn) {
        this.dismiss(cx);
        openAgentSettings(this.settingsAgent(reading.provider));
      } else {
        this.showProvider(reading.provider, cx);
      }
    };
    return Button.new(rowId)
      .role("menu_item")
      .accessibility_label(`${name}${plan}`)
      .w_full()
      .flex_none()
      .flex()
      .items_start()
      .px(RosterUI.USAGE_ROSTER__INSET_X_PX)
      .py(RosterUI.USAGE_ROSTER__ROW_INSET_Y_PX)
      .cursor_pointer()
      .rounded(RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX)
      .hover((style) => style.bg(themeColor(raw.hover)))
      .when(state?.signIn === true, (el) => el.on_click((_event, cx) => activate(cx)))
      .on_key_down((event, cx) => {
        if (event.key === "enter" || (event.key === "arrowright" && !state?.signIn)) activate(cx);
      })
      .child(
        v_flex()
          .w_full()
          .relative()
          .gap(RosterUI.USAGE_ROSTER__DETAILS_MARGIN_PX)
          .child(
            h_flex()
              .items_center()
              .gap(RosterUI.USAGE_ROSTER__PROVIDER_GAP_PX)
              .child(frame)
              .child(title)
              .when(state?.signIn === true, (el) => el.child(signIn))
              .when(compact, (el) => el.child(summary))
              .when(!compact, (el) => el.child(div().flex_1()))
              .when(!state?.signIn, (el) =>
                el.child(
                  div()
                    .id(`${USAGE_ROSTER__PROVIDER_DETAIL_TRIGGER_ID_PREFIX}${reading.provider}`)
                    .accessibility_label(`${name} ${copy.detail}`)
                    .flex_none()
                    .on_mouse_move(({ bounds }, cx) =>
                      this.showProvider(reading.provider, cx, bounds),
                    )
                    .on_hover((hovered) => {
                      if (!hovered && this.pendingDetail?.provider === reading.provider)
                        this.pendingDetail = null;
                    })
                    .child(
                      svg(PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_RIGHT_SVG)
                        .size(14)
                        .text_color(themeColor(raw.muted)),
                    ),
                ),
              ),
          )
          .when(state !== null, (el) => el.child(details))
          .when(!state && !compact, (el) => el.child(details)),
      );
  }

  private detailOverlay(): DetailOverlay | null {
    return (shared(BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY) as DetailOverlay | null) ?? null;
  }

  private closeDetail(): boolean {
    const pending = this.pendingDetail !== null;
    this.pendingDetail = null;
    const id = this.detailOverlayId;
    this.detailOverlayId = null;
    if (!id || this.detailOverlay()?.id !== id) return pending;
    setShared(BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY, null);
    closeOverlay(id);
    return true;
  }

  private detailPosition(trigger?: RosterBounds): DetailPosition {
    const viewport = viewportSize();
    const margin = USAGE_POPOVER__MARGIN_PX;
    const bottom = viewport.height - BOTTOM_STATUS_BAR__HEIGHT_PX - margin;
    const defaultWidth = rosterWidth(viewport.width);
    const bounds = this.rosterBounds;
    const right = bounds
      ? bounds.x + bounds.width
      : trigger
        ? trigger.x + trigger.width + RosterUI.USAGE_ROSTER__INSET_X_PX
        : margin + defaultWidth;
    const left = bounds?.x ?? right - defaultWidth;
    const rightSpace = viewport.width - margin - right;
    const leftSpace = left - margin;
    const fitsRight = rightSpace >= RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
    const fitsLeft = leftSpace >= RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
    const above = !fitsRight && !fitsLeft;
    const availableWidth = fitsRight
      ? rightSpace
      : fitsLeft
        ? leftSpace
        : viewport.width - 2 * margin;
    const width = Math.max(1, Math.min(PROVIDER_USAGE_DETAIL__WIDTH_PX, availableWidth));
    const rosterBottom = bounds ? bounds.y + bounds.height : bottom;
    const maxBottom = above
      ? Math.max(margin + 1, bounds?.y ?? trigger?.y ?? bottom)
      : rosterBottom;
    const maxHeight = Math.max(
      1,
      Math.min(RosterUI.USAGE_ROSTER__SUBMENU_HEIGHT_PX, maxBottom - margin),
    );
    const x = fitsRight
      ? right
      : fitsLeft
        ? left - width
        : Math.max(margin, Math.min(left, viewport.width - margin - width));
    return { x, bottom: maxBottom, width, maxHeight };
  }

  private showProvider(provider: string, cx: Cx, trigger?: RosterBounds): void {
    if (!this.active || (this.detailOverlayId && this.detailOverlay()?.provider === provider))
      return;
    const position = this.detailPosition(trigger);
    const measured = this.detailSizes.get(provider);
    if (measured?.width === position.width) {
      this.openDetail(provider, position, measured.height);
      return;
    }
    this.pendingDetail = { provider, position };
    const currentWidth = this.measurementWidth ?? this.detailPosition().width;
    if (position.width === currentWidth) return;
    this.measurementWidth = position.width;
    cx.notify();
  }

  private openDetail(provider: string, position: DetailPosition, measured: number): void {
    this.closeDetail();
    const { x, bottom, width, maxHeight } = position;
    const height = Math.min(maxHeight, measured);
    const id = openOverlay({
      mod: MOD__BOTTOM_STATUS_BAR_ID,
      kind: "popup",
      frame: "none",
      width,
      height,
      at: { x, y: bottom - height },
      props: { route: "provider-detail", provider, height },
    });
    this.detailOverlayId = id;
    setShared(BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY, { id, provider });
  }

  private measureDetail(reading: UsageReading, width: number): NativeElement {
    const id = `${USAGE_ROSTER__DETAIL_MEASUREMENT_ID_PREFIX}${reading.provider}`;
    return v_flex()
      .id(id)
      .absolute()
      .top(0)
      .left(0)
      .w(width)
      .on_size_change(({ height }) => {
        if (!this.active || height <= 0) return;
        const measured = Math.ceil(height / (Number(settings()?.zoom) || 1));
        this.detailSizes.set(reading.provider, { width, height: measured });
        const pending = this.pendingDetail;
        if (pending?.provider === reading.provider && pending.position.width === width) {
          this.openDetail(reading.provider, pending.position, measured);
        }
      })
      .child(
        providerUsagePanel(
          reading.provider,
          reading,
          `${USAGE_ROSTER__DETAIL_MEASUREMENT_PANEL_ID_PREFIX}${reading.provider}`,
        )
          .w_full()
          .max_h(RosterUI.USAGE_ROSTER__SUBMENU_HEIGHT_PX)
          .border_1()
          .invisible(),
      );
  }

  private visibleReadings(): UsageReading[] {
    const visibility = (shared(BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY) ?? {}) as Record<
      string,
      boolean
    >;
    return this.readings.filter((reading) => visibility[reading.provider] !== false);
  }

  private displayToggle(): NativeElement {
    const remaining = shared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY) === "left";
    const label = remaining ? copy.displayLeft : copy.displayUsed;
    const description = remaining ? copy.showUsed : copy.showLeft;
    return Button.new(remaining ? USAGE_ROSTER__DISPLAY_LEFT_ID : USAGE_ROSTER__DISPLAY_USED_ID)
      .flex_none()
      .text_color(themeColor(theme().muted))
      .role("menu_item")
      .accessibility_label(`${label}. ${description}`)
      .text_size(12)
      .font_medium()
      .cursor_pointer()
      .on_click((_event, cx) => {
        setShared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY, remaining ? "used" : "left");
        cx.notify();
      })
      .tooltip(description)
      .child(div().child(label));
  }

  render(refresh?: RefreshAction): NativeElement {
    if (this.route !== "usage-roster") {
      const input = props() as { provider?: string; height?: number } | null;
      const height = input?.height ?? RosterUI.USAGE_ROSTER__SUBMENU_HEIGHT_PX;
      const panel = providerUsageDetail(input?.provider ?? "")
        .when(this.route === "provider-detail", (panel) =>
          panel
            .w_full()
            .max_h(height)
            .border_1()
            .border_color(themeColor(theme().border))
            .rounded_md(),
        )
        .on_key_down((event, cx) => {
          if (event.key === "arrowleft" || event.key === "escape") {
            closeOverlay(this.overlay);
            cx.stop_propagation();
          }
        });
      return this.route === "provider-detail"
        ? v_flex().w_full().h(height).justify_end().child(panel)
        : panel;
    }
    const t = theme();
    const foreground = themeColor(t.foreground);
    const readings = this.visibleReadings().sort((a, b) => {
      const usage = (reading: UsageReading) =>
        Math.max(
          -1,
          ...reading.buckets
            .filter((bucket) => this.primary(bucket))
            .map((bucket) => bucket.usedPercent),
        );
      return usage(b) - usage(a);
    });
    const viewport = viewportSize();
    const margin = USAGE_POPOVER__MARGIN_PX;
    const height = Math.max(1, viewport.height - BOTTOM_STATUS_BAR__HEIGHT_PX - 2 * margin);

    const width = rosterWidth(viewport.width);
    const roster = v_flex()
      .id(USAGE_ROSTER__LIST_ID)
      .on_window_mouse_move(({ bounds }) => {
        this.rosterBounds = bounds;
      })
      .w(width)
      .max_h(height)
      .flex_none()
      .overflow_y_scrollbar()
      .bg(themeColor(t.popover))
      .border_1()
      .border_color(themeColor(t.border))
      .rounded_md()
      .text_color(foreground)
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(RosterUI.USAGE_ROSTER__METRIC_GAP_PX)
          .pl(RosterUI.USAGE_ROSTER__INSET_X_PX)
          .pr(RosterUI.USAGE_ROSTER__HEADER_END_PX)
          .pt(RosterUI.USAGE_ROSTER__HEADER_TOP_PX)
          .pb(USAGE_POPOVER__GAP_PX)
          .child(
            div().font_semibold().text_size(RosterUI.USAGE_ROSTER__TITLE_SIZE_PX).child(copy.title),
          )
          .child(
            div()
              .min_w(0)
              .text_color(themeColor(t.muted))
              .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
              .child(copy.allAgents),
          )
          .when(refresh !== undefined, (header) =>
            header.child(
              Button.new(USAGE_ROSTER__REFRESH_BUTTON_ID)
                .tooltip(copy.refreshTooltip)
                .role("menu_item")
                .accessibility_label(copy.refresh)
                .size(20)
                .flex_none()
                .flex()
                .items_center()
                .justify_center()
                .cursor_pointer()
                .on_click((_event, cx) => {
                  if (refresh && !refresh.active) refresh.request(cx);
                })
                .child(
                  svg(PRODUCT_ASSET__REFRESH_CW_SVG)
                    .size(12)
                    .text_color(themeColor(t.muted))
                    .when(refresh?.active === true, (el) => el.spin(1000)),
                ),
            ),
          )
          .child(div().flex_1())
          .child(this.displayToggle()),
      )
      .child(
        v_flex()
          .flex_none()
          .w_full()
          .px(RosterUI.USAGE_ROSTER__INSET_X_PX)
          .pb(RosterUI.USAGE_ROSTER__ROW_INSET_Y_PX)
          .child(
            h_flex()
              .role("radio_group")
              .accessibility_label(copy.detail)
              .w_full()
              .p(2)
              .rounded(RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX)
              .border_1()
              .border_color(themeColor(t.border))
              .bg(themeColor(t.canvas ?? t.popover))
              .child(
                this.segments(
                  shared(BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY) === "compact"
                    ? "compact"
                    : "detailed",
                  [
                    [
                      USAGE_ROSTER__DENSITY_DETAILED_ID,
                      copy.detailed,
                      copy.detailedTooltip,
                      "detailed",
                    ],
                    [
                      USAGE_ROSTER__DENSITY_COMPACT_ID,
                      copy.compact,
                      copy.compactTooltip,
                      "compact",
                    ],
                  ],
                  BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
                ),
              ),
          ),
      )
      .child(
        v_flex()
          .flex_none()
          .border_t(1)
          .border_color(themeColor(t.border))
          .children(readings.map((reading) => this.row(reading, width))),
      );
    const measurementWidth = this.measurementWidth ?? this.detailPosition().width;
    return h_flex()
      .id(USAGE_ROSTER__POPOVER_ID)
      .relative()
      .on_key_down((event, cx) => {
        if (event.key !== "arrowleft" && event.key !== "escape") return;
        if (this.closeDetail()) cx.stop_propagation();
        else if (event.key === "escape") this.dismiss(cx);
      })
      .children(readings.map((reading) => this.measureDetail(reading, measurementWidth)))
      .child(roster);
  }
}
