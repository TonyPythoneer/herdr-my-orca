import {
  BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
} from "@/config/definitions/bottom-status-bar-state";
import { providerLogoIcon, usageBar } from "@/ui/regions/bottom-status-bar/usage-meter";
import {
  PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_RIGHT_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
} from "@/config/definitions/product-assets";
import type { NativeElement } from "gpui-kit";
import { closeOverlay, props, setShared, settings, shared, theme } from "herdr";
import { openOverlay } from "@/apis/native/herdr/core-routing";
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
} from "@/config/definitions/ui-ids/usage-roster-ids";
import {
  BOTTOM_STATUS_BAR__HEIGHT_PX,
  USAGE_POPOVER__GAP_PX,
  USAGE_POPOVER__MARGIN_PX,
  PROVIDER_LOGO_ICON__SIZE_PX,
} from "@/config/ui-settings/bottom-status-bar-layout";
import { MOD__BOTTOM_STATUS_BAR_ID } from "@/config/definitions/mod-ids";
import { PROVIDER_USAGE_DETAIL__WIDTH_PX } from "@/config/ui-settings/provider-usage-detail-layout";
import * as RosterUI from "@/config/ui-settings/usage-roster-layout";
import {
  USAGE__PROVIDER_AGENT_KEYS,
  USAGE__AGENT_SWITCH_POLL_INTERVAL_MS,
} from "@/config/system-settings/usage-policy";
import { isAgentEnabled } from "@/stores/agent/switches";
import { openAgentSettings } from "@/ui/regions/bottom-status-bar/open-agent-settings";
import { ResetCountdownClock } from "@/ui/regions/bottom-status-bar/reset-countdown-clock";
import { formatResetDuration } from "@/models/usage";
import { usageBucketDetail, usageProviderLabel } from "@/services/usage/usage-sources";
import type { UsageBucket, UsageReading, UsageRowState } from "@/stores/usage/usage";
import type { Cx } from "@/apis/native/herdr/follow-terminal";
import { themeColor } from "@/ui/runtime/theme-color";
import { USAGE_LINE_COPY } from "@/ui/regions/bottom-status-bar/usage-line-states";
import { USAGE_ROSTER_COPY as copy } from "@/ui/regions/bottom-status-bar/usage-roster-copy";
import {
  providerUsageDetail,
  providerUsagePanel,
} from "@/ui/regions/bottom-status-bar/provider-usage-detail";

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
type UsageRowModel = {
  reading: UsageReading;
  name: string;
  remaining: boolean;
  compact: boolean;
  headline?: UsageBucket;
  topScoped?: UsageBucket;
  urgentScoped?: UsageBucket;
  state: { label: string; signIn: boolean } | null;
  plan: string;
  reset: { text: string; at: string | number | null | undefined };
  narrow: boolean;
};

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

function detailRightEdge(
  bounds: RosterBounds | null,
  trigger: RosterBounds | undefined,
  margin: number,
  defaultWidth: number,
): number {
  if (bounds) return bounds.x + bounds.width;
  if (trigger) return trigger.x + trigger.width + RosterUI.USAGE_ROSTER__INSET_X_PX;
  return margin + defaultWidth;
}

function detailAvailableWidth({
  fitsRight,
  fitsLeft,
  rightSpace,
  leftSpace,
  viewportWidth,
  margin,
}: {
  fitsRight: boolean;
  fitsLeft: boolean;
  rightSpace: number;
  leftSpace: number;
  viewportWidth: number;
  margin: number;
}): number {
  if (fitsRight) return rightSpace;
  if (fitsLeft) return leftSpace;
  return viewportWidth - 2 * margin;
}

function detailBottom({
  above,
  bounds,
  trigger,
  bottom,
  margin,
  rosterBottom,
}: {
  above: boolean;
  bounds: RosterBounds | null;
  trigger: RosterBounds | undefined;
  bottom: number;
  margin: number;
  rosterBottom: number;
}): number {
  if (!above) return rosterBottom;
  return Math.max(margin + 1, bounds?.y ?? trigger?.y ?? bottom);
}

function detailX({
  fitsRight,
  fitsLeft,
  right,
  left,
  width,
  margin,
  viewportWidth,
}: {
  fitsRight: boolean;
  fitsLeft: boolean;
  right: number;
  left: number;
  width: number;
  margin: number;
  viewportWidth: number;
}): number {
  if (fitsRight) return right;
  if (fitsLeft) return left - width;
  return Math.max(margin, Math.min(left, viewportWidth - margin - width));
}

function segmentedControl(
  selected: string,
  options: Array<[id: string, label: string, tooltip: string, value: string]>,
  stateKey: string,
  { heightPx = RosterUI.USAGE_ROSTER__SEGMENT_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  const t = theme();
  const choose = (value: string, cx: Cx) => {
    if (value === selected) return;
    setShared(stateKey, value);
    cx.notify();
  };
  return (
    <h_flex w_full>
      {options.map(([id, label, tooltip, value]) => (
        <Button
          id={id}
          w="50%"
          min_w={0}
          h={heightPx}
          rounded={RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX}
          role="radio_button"
          checked={selected === value}
          accessibility_label={label}
          tooltip={tooltip}
          flex
          items_center
          justify_center
          font_medium
          text_size={12}
          text_color={themeColor(selected === value ? t.foreground : t.muted)}
          bg={selected === value ? themeColor(t.selected ?? t.hover) : undefined}
          hover={(style) => style.text_color(themeColor(t.foreground))}
          cursor_pointer
          on_click={(_event, cx) => choose(value, cx)}
          on_key_down={(event, cx) => {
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
          }}
        >
          {label}
        </Button>
      ))}
    </h_flex>
  );
}

function compactValue(
  text: string,
  { widthPx = RosterUI.USAGE_ROSTER__COMPACT_VALUE_WIDTH_PX }: { widthPx?: number } = {},
): NativeElement {
  return (
    <div w={widthPx} text_right font_medium text_size={12}>
      {text}
    </div>
  );
}

function providerFrame(
  model: UsageRowModel,
  raw: ReturnType<typeof theme>,
  { sizePx = RosterUI.USAGE_ROSTER__PROVIDER_ICON_FRAME_PX }: { sizePx?: number } = {},
): NativeElement {
  return (
    <div
      size={sizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={RosterUI.USAGE_ROSTER__PROVIDER_FRAME_RADIUS_PX}
      bg={themeColor(raw.raised)}
      border_1
      border_color={themeColor(raw.border)}
    >
      {providerLogoIcon(
        { muted: themeColor(raw.muted) },
        model.reading.provider,
        PROVIDER_LOGO_ICON__SIZE_PX,
      )}
    </div>
  );
}

function detailChevron(
  raw: ReturnType<typeof theme>,
  { sizePx = 14 }: { sizePx?: number } = {},
): NativeElement {
  return (
    <svg
      path={PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_RIGHT_SVG}
      size={sizePx}
      text_color={themeColor(raw.muted)}
    />
  );
}

type RefreshButtonSizes = { buttonSizePx?: number; iconSizePx?: number };

function refreshButtonView(
  t: ReturnType<typeof theme>,
  refresh?: RefreshAction,
  { buttonSizePx = 20, iconSizePx = 12 }: RefreshButtonSizes = {},
): NativeElement {
  return (
    <Button
      id={USAGE_ROSTER__REFRESH_BUTTON_ID}
      tooltip={copy.refreshTooltip}
      role="menu_item"
      accessibility_label={copy.refresh}
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      cursor_pointer
      on_click={(_event, cx) => {
        if (refresh && !refresh.active) refresh.request(cx);
      }}
    >
      <svg
        path={PRODUCT_ASSET__REFRESH_CW_SVG}
        size={iconSizePx}
        text_color={themeColor(t.muted)}
        spin={refresh?.active === true ? 1000 : undefined}
      />
    </Button>
  );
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
    return (
      <h_flex
        items_center
        gap={RosterUI.USAGE_ROSTER__METRIC_GAP_PX}
        tooltip={usageBucketDetail(bucket)}
      >
        <div
          text_color={themeColor(t.muted)}
          text_size={RosterUI.USAGE_ROSTER__METRIC_LABEL_SIZE_PX}
        >
          {label}
        </div>
        {usageBar(
          { muted: themeColor(t.muted), raised: themeColor(t.raised) },
          percent,
          RosterUI.USAGE_ROSTER__METRIC_WIDTH_PX,
          RosterUI.USAGE_ROSTER__METRIC_HEIGHT_PX,
        )}
        <div text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}>{`${Math.round(percent)}%`}</div>
      </h_flex>
    );
  }

  private rowModel(reading: UsageReading, width: number): UsageRowModel {
    const primary = reading.buckets.filter((bucket) => this.primary(bucket));
    const scoped = reading.buckets.filter((bucket) => !this.primary(bucket));
    const headline = [...primary].sort((a, b) => b.usedPercent - a.usedPercent)[0];
    const topScoped = [...scoped].sort((a, b) => b.usedPercent - a.usedPercent)[0];
    const urgentScoped =
      headline &&
      headline.usedPercent < RosterUI.USAGE_ROSTER__URGENT_PERCENT &&
      topScoped &&
      topScoped.usedPercent >= RosterUI.USAGE_ROSTER__URGENT_PERCENT
        ? topScoped
        : undefined;
    const compact = shared(BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY) === "compact";
    return {
      reading,
      name:
        reading.provider === "claude"
          ? USAGE_LINE_COPY.claude
          : usageProviderLabel(reading.provider),
      remaining: shared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY) === "left",
      compact,
      headline,
      topScoped,
      urgentScoped,
      state: this.rowState(reading),
      plan: reading.planLabel ? " · " + reading.planLabel : "",
      reset: this.resetCaption(compact && headline ? [headline] : reading.buckets),
      narrow: width < RosterUI.USAGE_ROSTER__COMPACT_RESET_MIN_WIDTH_PX,
    };
  }

  private rowCaption(text: string, raw: ReturnType<typeof theme>): NativeElement {
    return (
      <div
        flex_none
        font_normal
        text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}
        text_color={themeColor(raw.muted)}
      >
        {text}
      </div>
    );
  }

  private compactSummary(model: UsageRowModel, raw: ReturnType<typeof theme>): NativeElement[] {
    if (model.state) return [];
    const shown = (used: number): number => Math.round(model.remaining ? 100 - used : used);
    const label = (bucket: UsageBucket): string => bucket.label || bucket.name || copy.usage;
    if (model.headline) {
      const content: NativeElement[] = [];
      if (model.urgentScoped)
        content.push(
          this.rowCaption(
            label(model.urgentScoped) + " " + shown(model.urgentScoped.usedPercent) + "%",
            raw,
          ),
        );
      content.push(
        usageBar(
          { muted: themeColor(raw.muted), raised: themeColor(raw.raised) },
          shown(model.headline.usedPercent),
          RosterUI.USAGE_ROSTER__COMPACT_METRIC_WIDTH_PX,
          RosterUI.USAGE_ROSTER__METRIC_HEIGHT_PX,
        ),
        compactValue(shown(model.headline.usedPercent) + "%"),
      );
      return content;
    }
    if (model.topScoped)
      return [
        <h_flex flex_none items_center gap={4} font_medium text_size={12}>
          {this.rowCaption(label(model.topScoped), raw)}
          {shown(model.topScoped.usedPercent) + "%"}
        </h_flex>,
      ];
    return [this.rowCaption(copy.notChecked, raw)];
  }

  private rowTitle(model: UsageRowModel, raw: ReturnType<typeof theme>): NativeElement {
    return (
      <h_flex items_center min_w={0} gap={RosterUI.USAGE_ROSTER__METRIC_GAP_PX}>
        <div font_medium text_size={RosterUI.USAGE_ROSTER__TITLE_SIZE_PX}>
          {model.name}
        </div>
        {model.plan !== "" && (
          <div text_size={RosterUI.USAGE_ROSTER__TITLE_SIZE_PX} text_color={themeColor(raw.muted)}>
            {model.plan}
          </div>
        )}
        {!model.compact && !model.narrow && model.reset.text !== "" && (
          <div
            text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}
            text_color={themeColor(raw.muted)}
          >
            {model.reset.text}
          </div>
        )}
      </h_flex>
    );
  }

  private rowSummary(model: UsageRowModel, raw: ReturnType<typeof theme>): NativeElement {
    if (!model.compact) return <div />;
    return (
      <h_flex flex_1 justify_end items_center gap={RosterUI.USAGE_ROSTER__METRIC_GAP_PX}>
        {!model.narrow && model.reset.text !== "" && !model.urgentScoped && (
          <div
            accessibility_label={
              copy.resetAccessible + " " + formatResetDuration(model.reset.at, Date.now(), true)
            }
            text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}
            text_color={themeColor(raw.muted)}
          >
            {formatResetDuration(model.reset.at, Date.now(), true)}
          </div>
        )}
        {this.compactSummary(model, raw)}
      </h_flex>
    );
  }

  private rowDetails(model: UsageRowModel, raw: ReturnType<typeof theme>): NativeElement {
    if (model.state)
      return (
        <div
          pl={RosterUI.USAGE_ROSTER__DETAILS_INSET_PX}
          text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}
          text_color={themeColor(raw.muted)}
        >
          {model.state.label}
        </div>
      );
    if (model.compact) return <div />;
    return (
      <h_flex
        flex_wrap
        pl={RosterUI.USAGE_ROSTER__DETAILS_INSET_PX}
        gap_x={RosterUI.USAGE_ROSTER__PROVIDER_GAP_PX}
        gap_y={RosterUI.USAGE_ROSTER__DETAILS_ROW_GAP_PX}
      >
        {model.reading.buckets.map((bucket) => this.metric(bucket, model.remaining))}
      </h_flex>
    );
  }

  private rowHeading(model: UsageRowModel, raw: ReturnType<typeof theme>): NativeElement {
    return (
      <h_flex items_center gap={RosterUI.USAGE_ROSTER__PROVIDER_GAP_PX}>
        {providerFrame(model, raw)}
        {this.rowTitle(model, raw)}
        {model.state?.signIn === true && (
          <div
            px={10}
            py={2}
            rounded={RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX}
            border_1
            border_color={themeColor(raw.border)}
            bg={themeColor(raw.raised)}
            text_size={12}
          >
            {copy.signIn}
          </div>
        )}
        {model.compact && this.rowSummary(model, raw)}
        {!model.compact && <div flex_1 />}
        {!model.state?.signIn && this.providerDetailTrigger(model, raw)}
      </h_flex>
    );
  }

  private providerDetailTrigger(
    model: UsageRowModel,
    raw: ReturnType<typeof theme>,
  ): NativeElement {
    return (
      <div
        id={USAGE_ROSTER__PROVIDER_DETAIL_TRIGGER_ID_PREFIX + model.reading.provider}
        accessibility_label={model.name + " " + copy.detail}
        flex_none
        on_mouse_move={({ bounds }, cx) => this.showProvider(model.reading.provider, cx, bounds)}
        on_hover={(hovered) => {
          if (!hovered && this.pendingDetail?.provider === model.reading.provider)
            this.pendingDetail = null;
        }}
      >
        {detailChevron(raw)}
      </div>
    );
  }

  private activateRow(model: UsageRowModel, cx: Cx): void {
    if (model.state?.signIn) {
      this.dismiss(cx);
      openAgentSettings(this.settingsAgent(model.reading.provider));
      return;
    }
    this.showProvider(model.reading.provider, cx);
  }

  private row(reading: UsageReading, width: number): NativeElement {
    const model = this.rowModel(reading, width);
    const raw = theme();
    const id = USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX + reading.provider;
    return (
      <Button
        id={id}
        role="menu_item"
        accessibility_label={model.name + model.plan}
        w_full
        flex_none
        flex
        items_start
        px={RosterUI.USAGE_ROSTER__INSET_X_PX}
        py={RosterUI.USAGE_ROSTER__ROW_INSET_Y_PX}
        cursor_pointer
        rounded={RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX}
        hover={(style) => style.bg(themeColor(raw.hover))}
        on_click={
          model.state?.signIn === true ? (_event, cx) => this.activateRow(model, cx) : undefined
        }
        on_key_down={(event, cx) => {
          if (event.key === "enter" || (event.key === "arrowright" && !model.state?.signIn))
            this.activateRow(model, cx);
        }}
      >
        <v_flex w_full relative gap={RosterUI.USAGE_ROSTER__DETAILS_MARGIN_PX}>
          {this.rowHeading(model, raw)}
          {(model.state !== null || !model.compact) && this.rowDetails(model, raw)}
        </v_flex>
      </Button>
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
    const right = detailRightEdge(bounds, trigger, margin, defaultWidth);
    const left = bounds?.x ?? right - defaultWidth;
    const rightSpace = viewport.width - margin - right;
    const leftSpace = left - margin;
    const fitsRight = rightSpace >= RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
    const fitsLeft = leftSpace >= RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
    const above = !fitsRight && !fitsLeft;
    const availableWidth = detailAvailableWidth({
      fitsRight,
      fitsLeft,
      rightSpace,
      leftSpace,
      viewportWidth: viewport.width,
      margin,
    });
    const width = Math.max(1, Math.min(PROVIDER_USAGE_DETAIL__WIDTH_PX, availableWidth));
    const rosterBottom = bounds ? bounds.y + bounds.height : bottom;
    const maxBottom = detailBottom({ above, bounds, trigger, bottom, margin, rosterBottom });
    const maxHeight = Math.max(
      1,
      Math.min(RosterUI.USAGE_ROSTER__SUBMENU_HEIGHT_PX, maxBottom - margin),
    );
    const x = detailX({
      fitsRight,
      fitsLeft,
      right,
      left,
      width,
      margin,
      viewportWidth: viewport.width,
    });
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
    return (
      <v_flex
        id={id}
        absolute
        top={0}
        left={0}
        w={width}
        on_size_change={({ height }) => {
          if (!this.active || height <= 0) return;
          const measured = Math.ceil(height / (Number(settings()?.zoom) || 1));
          this.detailSizes.set(reading.provider, { width, height: measured });
          const pending = this.pendingDetail;
          if (pending?.provider === reading.provider && pending.position.width === width) {
            this.openDetail(reading.provider, pending.position, measured);
          }
        }}
      >
        {providerUsagePanel(
          reading.provider,
          reading,
          `${USAGE_ROSTER__DETAIL_MEASUREMENT_PANEL_ID_PREFIX}${reading.provider}`,
        )
          .w_full()
          .max_h(RosterUI.USAGE_ROSTER__SUBMENU_HEIGHT_PX)
          .border_1()
          .invisible()}
      </v_flex>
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
    return (
      <Button
        id={remaining ? USAGE_ROSTER__DISPLAY_LEFT_ID : USAGE_ROSTER__DISPLAY_USED_ID}
        flex_none
        text_color={themeColor(theme().muted)}
        role="menu_item"
        accessibility_label={`${label}. ${description}`}
        text_size={12}
        font_medium
        cursor_pointer
        on_click={(_event, cx) => {
          setShared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY, remaining ? "used" : "left");
          cx.notify();
        }}
        tooltip={description}
      >
        {label}
      </Button>
    );
  }

  private renderDetailRoute(): NativeElement {
    const input = props() as { provider?: string; height?: number } | null;
    const height = input?.height ?? RosterUI.USAGE_ROSTER__SUBMENU_HEIGHT_PX;
    const detail = providerUsageDetail(input?.provider ?? "")
      .when(this.route === "provider-detail", (element) =>
        element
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
    if (this.route === "provider-detail")
      return (
        <v_flex w_full h={height} justify_end>
          {detail}
        </v_flex>
      );
    return detail;
  }

  private orderedReadings(): UsageReading[] {
    return this.visibleReadings().sort((left, right) => {
      const usage = (reading: UsageReading): number =>
        Math.max(
          -1,
          ...reading.buckets
            .filter((bucket) => this.primary(bucket))
            .map((bucket) => bucket.usedPercent),
        );
      return usage(right) - usage(left);
    });
  }

  private rosterHeader(t: ReturnType<typeof theme>, refresh?: RefreshAction): NativeElement {
    return (
      <h_flex
        flex_none
        items_center
        gap={RosterUI.USAGE_ROSTER__METRIC_GAP_PX}
        pl={RosterUI.USAGE_ROSTER__INSET_X_PX}
        pr={RosterUI.USAGE_ROSTER__HEADER_END_PX}
        pt={RosterUI.USAGE_ROSTER__HEADER_TOP_PX}
        pb={USAGE_POPOVER__GAP_PX}
      >
        <div font_semibold text_size={RosterUI.USAGE_ROSTER__TITLE_SIZE_PX}>
          {copy.title}
        </div>
        <div
          min_w={0}
          text_color={themeColor(t.muted)}
          text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}
        >
          {copy.allAgents}
        </div>
        {refresh !== undefined && refreshButtonView(t, refresh)}
        <div flex_1 />
        {this.displayToggle()}
      </h_flex>
    );
  }

  private densityControl(t: ReturnType<typeof theme>): NativeElement {
    const selected =
      shared(BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY) === "compact" ? "compact" : "detailed";
    return (
      <v_flex
        flex_none
        w_full
        px={RosterUI.USAGE_ROSTER__INSET_X_PX}
        pb={RosterUI.USAGE_ROSTER__ROW_INSET_Y_PX}
      >
        <h_flex
          role="radio_group"
          accessibility_label={copy.detail}
          w_full
          p={2}
          rounded={RosterUI.USAGE_ROSTER__SEGMENT_RADIUS_PX}
          border_1
          border_color={themeColor(t.border)}
          bg={themeColor(t.canvas ?? t.popover)}
        >
          {segmentedControl(
            selected,
            [
              [USAGE_ROSTER__DENSITY_DETAILED_ID, copy.detailed, copy.detailedTooltip, "detailed"],
              [USAGE_ROSTER__DENSITY_COMPACT_ID, copy.compact, copy.compactTooltip, "compact"],
            ],
            BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
          )}
        </h_flex>
      </v_flex>
    );
  }

  private providerRows(
    readings: UsageReading[],
    width: number,
    t: ReturnType<typeof theme>,
  ): NativeElement {
    return (
      <v_flex flex_none border_t={1} border_color={themeColor(t.border)}>
        {readings.map((reading) => this.row(reading, width))}
      </v_flex>
    );
  }

  private roster(
    readings: UsageReading[],
    refresh: RefreshAction | undefined,
    width: number,
    height: number,
    t: ReturnType<typeof theme>,
  ): NativeElement {
    return (
      <v_flex
        id={USAGE_ROSTER__LIST_ID}
        on_window_mouse_move={({ bounds }) => {
          this.rosterBounds = bounds;
        }}
        w={width}
        max_h={height}
        flex_none
        overflow_y_scrollbar
        bg={themeColor(t.popover)}
        border_1
        border_color={themeColor(t.border)}
        rounded_md
        text_color={themeColor(t.foreground)}
      >
        {this.rosterHeader(t, refresh)}
        {this.densityControl(t)}
        {this.providerRows(readings, width, t)}
      </v_flex>
    );
  }

  private renderRoster(refresh?: RefreshAction): NativeElement {
    const readings = this.orderedReadings();
    const viewport = viewportSize();
    const height = Math.max(
      1,
      viewport.height - BOTTOM_STATUS_BAR__HEIGHT_PX - 2 * USAGE_POPOVER__MARGIN_PX,
    );
    const width = rosterWidth(viewport.width);
    const t = theme();
    const roster = this.roster(readings, refresh, width, height, t);
    const measurementWidth = this.measurementWidth ?? this.detailPosition().width;
    return (
      <h_flex
        id={USAGE_ROSTER__POPOVER_ID}
        relative
        on_key_down={(event, cx) => {
          if (event.key !== "arrowleft" && event.key !== "escape") return;
          if (this.closeDetail()) cx.stop_propagation();
          else if (event.key === "escape") this.dismiss(cx);
        }}
      >
        {readings.map((reading) => this.measureDetail(reading, measurementWidth))}
        {roster}
      </h_flex>
    );
  }

  render(refresh?: RefreshAction): NativeElement {
    if (this.route !== "usage-roster") return this.renderDetailRoute();
    return this.renderRoster(refresh);
  }
}
