import {
  BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
  BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
} from "@/config/definitions/bottom-status-bar-state";
import {
  providerLogoIcon,
  sharedAsset,
  usageBar,
} from "@/ui/regions/bottom-status-bar/usage-meter";
import {
  PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR,
  PRODUCT_ASSET__REFRESH_CW_SVG,
  PRODUCT_ASSET__TRIANGLE_ALERT_SVG,
} from "@/config/definitions/product-assets";
import {
  BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID,
  BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID,
  BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID,
  BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID,
  BOTTOM_STATUS_BAR__REFRESH_USAGE_TOOLTIP_ID,
  BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID,
} from "@/config/definitions/ui-ids/bottom-status-bar-ids";
import type { Color, NativeElement } from "gpui-kit";
import { Popover } from "gpui-base";
import { machines, props, setShared, shared, theme, updates } from "herdr";
import { run } from "@/apis/native/herdr/core-routing";
import { themeColor } from "@/ui/runtime/theme-color";
import { USAGE_ROSTER_COPY } from "@/ui/regions/bottom-status-bar/usage-roster-copy";
import { HoverTooltipArrow, hoverTooltip } from "@/ui/components/hover-tooltip";
import {
  StatusBarVisibilityDropdownMenu,
  openVisibilityMenu,
} from "@/ui/regions/bottom-status-bar/footer-visibility-menu";
import * as BottomStatusBarUI from "@/config/ui-settings/bottom-status-bar-layout";
import { SPINNER__PERIOD_MS } from "@/config/ui-settings/primitives/ui-settings";
import { StatusUsageCoordinator } from "@/ui/regions/bottom-status-bar/status-polling";
import { WorktreeFollow } from "@/ui/regions/bottom-status-bar/worktree-follow";
import { ResetCountdownClock } from "@/ui/regions/bottom-status-bar/reset-countdown-clock";
import type { Cx } from "@/apis/native/herdr/follow-terminal";
import {
  formatBucketChipLabel,
  getTightestUsageBucket,
  type UsageReading,
} from "@/stores/usage/usage";
import {
  formatUsageDetailParts,
  visibleUsageReadings,
  usageProviderLabel,
  type UsageDetailPart,
} from "@/services/usage/usage-sources";

import { USAGE_ROSTER__ANCHOR_ID } from "@/config/definitions/ui-ids/usage-roster-ids";

export type { Cx } from "@/apis/native/herdr/follow-terminal";
import { UsagePopover } from "@/ui/regions/bottom-status-bar/usage-popover";
import { footerControlHover } from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import {
  chooseUsageRowLayout,
  usageEmptyStateCard,
  usageErrorAlert,
  usageGroupedPools,
  usageOverflowChip,
  USAGE_LINE_COPY,
  type UsageRowWidths,
} from "@/ui/regions/bottom-status-bar/usage-line-states";

function hostSummary(): { connected: number; known: boolean } {
  const hosts = (machines() ?? []).filter((machine) => machine.name !== null);
  return {
    connected: hosts.filter((machine) => machine.layout === "ready").length,
    known: hosts.length > 0 && !hosts.some((machine) => machine.layout === "loading"),
  };
}

type StatusTheme = Record<
  "surface" | "border" | "raised" | "hover" | "foreground" | "muted" | "blocked" | "done",
  Color
>;
type UsageChipOptions = {
  t: StatusTheme;
  reading: UsageReading;
  compactForm: boolean;
  compactDensity: boolean;
  remaining: boolean;
  tightestOnly?: boolean;
};
type UsageChipRowOptions = Omit<UsageChipOptions, "reading">;

type SegmentOptions = {
  muted?: boolean;
  on?: () => void;
  iconColor?: Color;
  spin?: boolean;
  iconSizePx?: number;
};

function statusTheme(): StatusTheme {
  const t = theme();
  return {
    surface: themeColor(t.surface),
    border: themeColor(t.border),
    raised: themeColor(t.raised),
    hover: themeColor(t.hover),
    foreground: themeColor(t.foreground),
    muted: themeColor(t.muted),
    blocked: themeColor(t.blocked),
    done: themeColor(t.done),
  };
}

function maintenanceSegment(
  t: StatusTheme,
  id: string,
  iconName: string,
  label: string,
  {
    muted,
    on,
    iconColor,
    spin,
    iconSizePx = BottomStatusBarUI.MAINTENANCE_SEGMENT__ICON_SIZE_PX,
  }: SegmentOptions = {},
): NativeElement {
  const segment = (
    <h_flex
      id={id}
      gap={BottomStatusBarUI.MAINTENANCE_SEGMENT__GAP_PX}
      px={BottomStatusBarUI.MAINTENANCE_SEGMENT__PADDING_X_PX}
      py={BottomStatusBarUI.MAINTENANCE_SEGMENT__PADDING_Y_PX}
      rounded={BottomStatusBarUI.MAINTENANCE_SEGMENT__RADIUS_PX}
      items_center
      text_size={BottomStatusBarUI.MAINTENANCE_SEGMENT__TEXT_SIZE_PX}
      text_color={muted ? t.muted : t.foreground}
      role={on ? "button" : undefined}
      accessibility_label={on ? label : undefined}
      cursor_pointer={Boolean(on)}
      hover={on ? footerControlHover : undefined}
      on_click={on}
    >
      <svg
        path={
          iconName === "refresh-cw"
            ? PRODUCT_ASSET__REFRESH_CW_SVG
            : sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${iconName}.svg`)
        }
        size={iconSizePx}
        flex_none
        text_color={iconColor ?? t.muted}
        spin={spin ? SPINNER__PERIOD_MS : undefined}
      />
      {label}
    </h_flex>
  );
  return on ? hoverTooltip(segment, label) : segment;
}

const openSettings = (section: string) => () => run("app.settings", { section });

function hostsSegment(t: StatusTheme, hosts: { connected: number }): NativeElement {
  return maintenanceSegment(
    t,
    BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID,
    "server",
    `${hosts.connected} host${hosts.connected === 1 ? "" : "s"}`,
    { muted: true, on: openSettings("machines") },
  );
}

function detailPart(
  t: StatusTheme,
  [pct, rest]: UsageDetailPart,
  compactDensity: boolean,
): NativeElement {
  return (
    <h_flex gap={BottomStatusBarUI.USAGE_DETAIL_PART__GAP_PX} items_center>
      {detailPercentParts(pct, compactDensity)}
      <div text_color={compactDensity ? t.muted : t.foreground}>{rest}</div>
    </h_flex>
  );
}

function detailPercentParts(pct: string | null, compactDensity: boolean): NativeElement[] {
  if (pct === null) return [];
  if (!compactDensity || !pct.endsWith("%")) return [<div>{pct}</div>];
  return [
    <div>{pct.slice(0, -1)}</div>,
    <div text_size={BottomStatusBarUI.USAGE_PERCENT__UNIT_SIZE_PX} opacity={0.7}>
      %
    </div>,
  ];
}

function usageDetailChip({
  t,
  reading,
  remaining,
  compactForm,
  compactDensity,
  tightestOnly = false,
}: UsageChipOptions): NativeElement {
  const first = getTightestUsageBucket(reading.buckets);
  const allParts = formatUsageDetailParts(reading, remaining);
  const parts = tightestOnly ? allParts.slice(0, 1) : allParts;
  return (
    <h_flex gap={BottomStatusBarUI.USAGE_DETAIL_CHIP__GAP_PX} items_center>
      {providerLogoIcon(t, reading.provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX)}
      {first && !compactForm
        ? [usageBar(t, remaining ? 100 - first.usedPercent : first.usedPercent)]
        : []}
      <h_flex
        gap={BottomStatusBarUI.USAGE_DETAIL_CHIP__PART_GAP_PX}
        items_center
        text_color={t.foreground}
      >
        {parts.flatMap((x, i) =>
          i
            ? [<div text_color={t.muted}>·</div>, detailPart(t, x, compactDensity)]
            : [detailPart(t, x, compactDensity)],
        )}
      </h_flex>
    </h_flex>
  );
}

function shownUsageReadings(readings: UsageReading[] | null): UsageReading[] {
  const visibility = (shared(BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY) ?? {}) as Record<
    string,
    boolean
  >;
  return visibleUsageReadings(readings).filter((reading) => visibility[reading.provider] !== false);
}

function pendingUsageChips(t: StatusTheme): NativeElement[] {
  return ["antigravity", "omp"].map((provider) => (
    <h_flex gap={BottomStatusBarUI.USAGE_PENDING_CHIP__GAP_PX} items_center text_color={t.muted}>
      {providerLogoIcon(t, provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX)}
      {USAGE_LINE_COPY.pending}
    </h_flex>
  ));
}

type UnitDividerSizes = { dividerWidthPx?: number; dividerHeightPx?: number };

function usageUnitLabel(
  t: StatusTheme,
  remaining: boolean,
  compact: boolean,
  { dividerWidthPx = 1, dividerHeightPx = 12 }: UnitDividerSizes = {},
): NativeElement {
  const label = remaining ? USAGE_LINE_COPY.remaining : USAGE_LINE_COPY.used;
  return (
    <h_flex
      items_center
      text_size={BottomStatusBarUI.USAGE_ROW__UNIT_SIZE_PX}
      text_color={t.muted}
      gap={compact ? 14 : undefined}
    >
      {label}
      {compact && <div w={dividerWidthPx} h={dividerHeightPx} bg={t.muted} opacity={0.6} />}
    </h_flex>
  );
}

function withStaleMarker(
  reading: UsageReading,
  content: NativeElement,
  t: StatusTheme,
  compact: boolean,
  {
    warningIconSizePx = BottomStatusBarUI.USAGE_STALE_WARNING__ICON_SIZE_PX,
  }: { warningIconSizePx?: number } = {},
): NativeElement {
  if (!reading.stale) return content;

  return (
    <h_flex
      items_center
      gap={
        compact
          ? BottomStatusBarUI.USAGE_ROW__COMPACT_GAP_PX
          : BottomStatusBarUI.USAGE_CLUSTER__ITEM_GAP_PX
      }
    >
      {content}
      <svg
        path={PRODUCT_ASSET__TRIANGLE_ALERT_SVG}
        size={warningIconSizePx}
        flex_none
        text_color={t.muted}
        opacity={0.8}
      />
    </h_flex>
  );
}

function usageStateContent(
  t: StatusTheme,
  reading: UsageReading,
  remaining: boolean,
  compactForm: boolean,
  tightestOnly: boolean,
): NativeElement | null {
  const logo = providerLogoIcon(t, reading.provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX);
  if (reading.rowState === "loading")
    return (
      <h_flex items_center>
        {logo}
        {USAGE_LINE_COPY.pending}
      </h_flex>
    );
  if (
    reading.status === "unavailable" ||
    reading.rowState === "unavailable" ||
    reading.rowState === "sign-in"
  )
    return (
      <h_flex items_center text_color={t.muted}>
        {logo}
        <div opacity={0.5}>{USAGE_LINE_COPY.unavailable}</div>
      </h_flex>
    );
  if (
    !compactForm &&
    reading.provider === "antigravity" &&
    reading.buckets.some((bucket) => bucket.group)
  )
    return (
      <h_flex items_center gap={5}>
        {logo}
        {usageGroupedPools(reading, remaining, tightestOnly)}
      </h_flex>
    );
  return null;
}

function usageErrorChip(t: StatusTheme, reading: UsageReading): NativeElement {
  return (
    <h_flex gap={BottomStatusBarUI.USAGE_ERROR_CHIP__GAP_PX} items_center text_color={t.muted}>
      {usageErrorAlert(reading)}
      {providerLogoIcon(t, reading.provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX)}
      <div text_size={BottomStatusBarUI.USAGE_ERROR_CHIP__TEXT_SIZE_PX}>{reading.label}</div>
    </h_flex>
  );
}

function usageChipRows(readings: UsageReading[], options: UsageChipRowOptions): NativeElement[] {
  return readings.map((reading) => usageChipContent({ ...options, reading }).flex_none());
}

function hasUsageBuckets(readings: UsageReading[]): boolean {
  return readings.some(
    (reading) => (reading.status === "ok" || reading.stale === true) && reading.buckets.length > 0,
  );
}

function usageRichContent(options: UsageChipOptions): NativeElement | null {
  const { t, reading, compactForm, compactDensity, remaining, tightestOnly = false } = options;
  const state = usageStateContent(t, reading, remaining, compactForm, tightestOnly);
  if (state) return withStaleMarker(reading, state, t, compactForm);
  if (reading.detail && (!tightestOnly || reading.buckets.length === 0))
    return withStaleMarker(
      reading,
      usageDetailChip({ ...options, compactForm, compactDensity, tightestOnly: false }),
      t,
      compactForm,
    );
  if (
    (reading.status === "ok" || reading.stale === true) &&
    reading.buckets.length > 0 &&
    !tightestOnly
  )
    return withStaleMarker(
      reading,
      usageDetailChip({ ...options, compactForm, compactDensity, tightestOnly: false }),
      t,
      compactForm,
    );
  return null;
}

function usageChipContent(options: UsageChipOptions): NativeElement {
  const { t, reading, compactForm, compactDensity, tightestOnly = false } = options;
  const headlineOnly = tightestOnly || compactDensity;
  const rich = usageRichContent({
    ...options,
    compactForm: compactForm || compactDensity,
    tightestOnly: headlineOnly,
  });
  if (rich) return rich;
  const tightest =
    reading.status === "ok" || reading.stale ? getTightestUsageBucket(reading.buckets) : null;
  if (!tightest) return usageErrorChip(t, reading);
  return withStaleMarker(
    reading,
    tightestUsageContent(options, tightest, headlineOnly),
    t,
    compactForm,
  );
}

function tightestUsageContent(
  options: UsageChipOptions,
  tightest: NonNullable<ReturnType<typeof getTightestUsageBucket>>,
  headlineOnly: boolean,
): NativeElement {
  const { t, reading, compactForm, remaining } = options;
  const usedPercent = remaining ? 100 - tightest.usedPercent : tightest.usedPercent;
  const label = tightest.group || tightest.name || usefulBucketLabel(tightest.label);
  const percent =
    headlineOnly || compactForm ? (
      <h_flex items_center text_color={t.foreground}>
        {usedPercent}
        <div text_size={BottomStatusBarUI.USAGE_PERCENT__UNIT_SIZE_PX} opacity={0.7}>
          %
        </div>
      </h_flex>
    ) : (
      <div text_color={t.foreground}>{`${usedPercent}% ${formatBucketChipLabel(tightest)}`}</div>
    );
  return (
    <h_flex
      gap={BottomStatusBarUI.USAGE_CHIP__GAP_PX}
      items_center
      accessibility_label={`${usageProviderLabel(reading.provider)} ${usedPercent}%`}
    >
      {providerLogoIcon(t, reading.provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX)}
      {headlineOnly && label ? label : null}
      {percent}
    </h_flex>
  );
}

function usefulBucketLabel(label: string | undefined): string {
  if (!label || /^(?:\d+[hmd]|wk|mo)$/i.test(label)) return "";
  return label;
}

type StatusBarSizes = { heightPx?: number; minHeightPx?: number };

function statusBarFrame(
  t: StatusTheme,
  usage: NativeElement,
  measurement: NativeElement,
  maintenance: NativeElement,
  {
    heightPx = BottomStatusBarUI.BOTTOM_STATUS_BAR__HEIGHT_PX,
    minHeightPx = BottomStatusBarUI.BOTTOM_STATUS_BAR__HEIGHT_PX,
  }: StatusBarSizes = {},
): NativeElement {
  return (
    <h_flex
      w_full
      font_normal
      h={heightPx}
      min_h={minHeightPx}
      flex_none
      pl={BottomStatusBarUI.BOTTOM_STATUS_BAR__PADDING_LEFT_PX}
      pr={BottomStatusBarUI.BOTTOM_STATUS_BAR__PADDING_RIGHT_PX}
      gap={BottomStatusBarUI.BOTTOM_STATUS_BAR__GAP_PX}
      items_center
      bg={t.surface}
      border_t={BottomStatusBarUI.BOTTOM_STATUS_BAR__TOP_BORDER_PX}
      border_color={t.border}
      text_size={BottomStatusBarUI.BOTTOM_STATUS_BAR__TEXT_SIZE_PX}
      text_color={t.foreground}
      overflow_hidden
      on_mouse_down={["right", (event) => openVisibilityMenu(event.position)]}
    >
      {usage}
      {measurement}
      {maintenance}
    </h_flex>
  );
}

function measurementFrame(
  unit: NativeElement,
  chips: NativeElement[],
  overflow: NativeElement,
  { leftPx = -10_000 }: { leftPx?: number } = {},
): NativeElement {
  return (
    <h_flex absolute top={0} left={leftPx} opacity={0} flex_none>
      {unit}
      {chips}
      {overflow}
    </h_flex>
  );
}

type OverflowChipSizes = { heightPx?: number; widthPx?: number };

function overflowChip(
  count: number,
  onSizeChange: (size: { width: number }, cx: Cx) => void,
  {
    heightPx = BottomStatusBarUI.USAGE_OVERFLOW__HEIGHT_PX,
    widthPx = BottomStatusBarUI.USAGE_OVERFLOW__WIDTH_PX,
  }: OverflowChipSizes = {},
): NativeElement {
  return (
    <h_flex
      h={heightPx}
      w={widthPx}
      px={BottomStatusBarUI.USAGE_OVERFLOW__PADDING_X_PX}
      rounded_full
      border_1
      text_size={BottomStatusBarUI.USAGE_OVERFLOW__TEXT_SIZE_PX}
      on_size_change={onSizeChange}
    >
      {`+${Math.max(1, count)}`}
    </h_flex>
  );
}

function refreshIcon(
  t: StatusTheme,
  pending: boolean,
  { sizePx = BottomStatusBarUI.REFRESH_USAGE_BUTTON__ICON_SIZE_PX }: { sizePx?: number } = {},
): NativeElement {
  return (
    <svg
      path={PRODUCT_ASSET__REFRESH_CW_SVG}
      size={sizePx}
      flex_none
      text_color={pending ? t.foreground : t.muted}
      spin={pending ? SPINNER__PERIOD_MS : undefined}
    />
  );
}

export default class StatusBarButton {
  private readonly refreshTooltipArrow = new HoverTooltipArrow();
  usage = new StatusUsageCoordinator();
  worktreeFollow = new WorktreeFollow();
  private resetCountdown = new ResetCountdownClock();
  private resetTimesKey = "";
  private context?: Cx;
  private usageWidth = Infinity;
  private usageMeasurements = new Map<string, number>();
  private usageLayoutUpdateQueued = false;
  private roster: UsagePopover | null = null;
  private popover: UsagePopover | null = null;
  private visibilityMenu: NativeElement | null = null;

  init(_props: unknown, cx: Cx): void {
    this.context = cx;
    const input = props() as { overlay?: string; route?: string } | null;
    if (
      input?.overlay &&
      (input.route === "usage-roster" ||
        input.route === "provider-detail" ||
        input.route === "codex-reset-confirm")
    ) {
      this.popover = new UsagePopover(input.overlay, input.route);
      this.popover.loadCredits(cx);
      return;
    }
    if (input?.overlay && input.route === "visibility-menu") {
      this.visibilityMenu = StatusBarVisibilityDropdownMenu(input.overlay);
      return;
    }
    this.usage.start(cx, (jobCx) => this.worktreeFollow.start(jobCx));
  }

  close(): void {
    this.resetCountdown.stop();
    this.resetTimesKey = "";
    this.context = undefined;
    this.popover?.close();
    this.roster?.close();
    this.roster = null;
    this.usage.stop();
    this.worktreeFollow.stop();
  }

  render(): NativeElement {
    if (this.popover) return this.popover.render();
    if (this.visibilityMenu) return this.visibilityMenu;
    if (shared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY) === undefined && this.usage.readings !== null)
      setShared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY, this.usage.readings);
    const t = statusTheme();
    const readings = shared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY) as UsageReading[] | null;
    const drawn = shownUsageReadings(readings);
    this.updateResetClock(drawn);

    return statusBarFrame(
      t,
      this.usageCluster(t, readings, drawn),
      this.measurementRow(t, drawn),
      this.maintenanceGroup(t),
    );
  }

  private measureUsageWidth(width: number, cx: Cx): void {
    if (width === this.usageWidth) return;
    this.usageWidth = width;
    this.scheduleUsageLayout(cx);
  }

  private updateResetClock(readings: UsageReading[]): void {
    if (!this.context) return;
    const resetTimes = readings.flatMap((reading) => [
      reading.resetTime,
      ...reading.buckets.map((bucket) => bucket.resetTime),
    ]);
    const key = resetTimes.map((time) => time ?? "").join("|");
    if (key === this.resetTimesKey) return;
    this.resetTimesKey = key;
    if (resetTimes.some(Boolean)) {
      const cx = this.context;
      void Promise.resolve().then(() => {
        if (this.context !== cx || this.resetTimesKey !== key) return;
        this.resetCountdown.start(
          cx,
          () =>
            (shared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY) as UsageReading[] | null)?.flatMap(
              (reading) => [
                reading.resetTime,
                ...reading.buckets.map((bucket) => bucket.resetTime),
              ],
            ) ?? [],
          () => cx.notify(),
        );
      });
    } else {
      this.resetCountdown.stop();
    }
  }

  private measureUsagePart(key: string, width: number, cx: Cx): void {
    if (Math.abs((this.usageMeasurements.get(key) ?? -1) - width) < 0.5) return;
    this.usageMeasurements.set(key, width);
    this.scheduleUsageLayout(cx);
  }

  private scheduleUsageLayout(cx: Cx): void {
    if (this.usageLayoutUpdateQueued) return;
    this.usageLayoutUpdateQueued = true;
    const context = this.context;
    void Promise.resolve().then(() => {
      this.usageLayoutUpdateQueued = false;
      if (context === this.context) cx.notify();
    });
  }

  private measurementRow(t: StatusTheme, drawn: UsageReading[]): NativeElement {
    if (drawn.length === 0) return <div />;
    const remaining = shared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY) === "left";
    const compact = shared(BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY) === "compact";
    const unit = usageUnitLabel(t, remaining, compact).on_size_change(({ width }, cx) =>
      this.measureUsagePart("unit", width, cx),
    );
    return measurementFrame(
      unit,
      drawn.flatMap((reading) =>
        ([0, 1, 2] as const).map((level) => (
          <h_flex
            flex_none
            on_size_change={({ width }, cx) =>
              this.measureUsagePart(`${reading.provider}:${level}`, width, cx)
            }
          >
            {usageChipContent({
              t,
              reading,
              compactForm: level > 0,
              compactDensity: compact,
              remaining,
              tightestOnly: level === 2,
            })}
          </h_flex>
        )),
      ),
      overflowChip(drawn.length, ({ width }, cx) => this.measureUsagePart("more", width, cx)),
    );
  }

  private usageRowWidths(drawn: UsageReading[], compact: boolean): UsageRowWidths {
    const chips: UsageRowWidths["chips"] = {};
    for (const reading of drawn) {
      chips[reading.provider] = [0, 1, 2].map(
        (level) => this.usageMeasurements.get(`${reading.provider}:${level}`) ?? 0,
      ) as [number, number, number];
    }
    return {
      available: Math.max(
        0,
        this.usageWidth -
          (this.usageMeasurements.get("refresh") ?? 0) -
          BottomStatusBarUI.USAGE_CLUSTER__GAP_PX -
          BottomStatusBarUI.USAGE_CLUSTER__PADDING_X_PX * 2,
      ),
      chipGap: compact
        ? BottomStatusBarUI.USAGE_ROW__COMPACT_GAP_PX
        : BottomStatusBarUI.USAGE_CLUSTER__ITEM_GAP_PX,
      unitLabelWidth: this.usageMeasurements.get("unit") ?? 0,
      moreChipWidth: this.usageMeasurements.get("more") ?? 0,
      chips,
    };
  }

  private usageLayout(drawn: UsageReading[], compact: boolean) {
    return chooseUsageRowLayout(
      this.usageRowWidths(drawn, compact),
      drawn.map((reading) => {
        const tightest = getTightestUsageBucket(reading.buckets);
        const percentage =
          (reading.status === "ok" || reading.stale === true) &&
          reading.buckets.length > 0 &&
          !(reading.detail && reading.text && !reading.stale);
        return {
          provider: reading.provider,
          urgent: Boolean(tightest && tightest.usedPercent >= 80),
          percentage: [percentage, percentage, percentage] as const,
        };
      }),
    );
  }

  private usageControl(
    t: StatusTheme,
    readings: UsageReading[] | null,
    drawn: UsageReading[],
    remaining: boolean,
    compactDensity: boolean,
  ): NativeElement {
    const layout = this.usageLayout(drawn, compactDensity);
    const collapsed = new Set(layout.collapsed);
    const visible = drawn.filter((reading) => !collapsed.has(reading.provider));
    const compact = compactDensity || layout.level > 0;
    const base: NativeElement = drawn.length ? (
      <Button
        id={BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID}
        role="button"
        accessibility_label={USAGE_LINE_COPY.usage}
        cursor_pointer
        hover={footerControlHover}
      />
    ) : (
      <h_flex />
    );
    return base
      .flex()
      .gap(
        compact
          ? BottomStatusBarUI.USAGE_ROW__COMPACT_GAP_PX
          : BottomStatusBarUI.USAGE_CLUSTER__ITEM_GAP_PX,
      )
      .items_center()
      .px(BottomStatusBarUI.USAGE_CLUSTER__PADDING_X_PX)
      .py(BottomStatusBarUI.USAGE_CLUSTER__PADDING_Y_PX)
      .rounded(BottomStatusBarUI.USAGE_CLUSTER__RADIUS_PX)
      .text_size(BottomStatusBarUI.USAGE_CLUSTER__TEXT_SIZE_PX)
      .font_normal()
      .when(hasUsageBuckets(visible), (el) =>
        el.child(usageUnitLabel(t, remaining, compactDensity)),
      )
      .when(
        drawn.length === 0 && readings !== null && visibleUsageReadings(readings).length === 0,
        (el) => el.child(usageEmptyStateCard()),
      )
      .when(readings === null, (el) => el.children(pendingUsageChips(t)))
      .overflow_hidden()
      .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
      .children(
        usageChipRows(visible, {
          t,
          compactForm: compact,
          compactDensity,
          remaining,
          tightestOnly: layout.level === 2,
        }),
      )
      .when(layout.collapsed.length > 0, (el) =>
        el.child(usageOverflowChip(drawn.filter((reading) => collapsed.has(reading.provider)))),
      );
  }

  usageCluster(
    t: StatusTheme,
    readings: UsageReading[] | null,
    drawn: UsageReading[],
  ): NativeElement {
    const remaining = shared(BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY) === "left";
    const compactDensity = shared(BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY) === "compact";
    const trigger = this.usageControl(t, readings, drawn, remaining, compactDensity);
    const control = drawn.length
      ? Popover.new(USAGE_ROSTER__ANCHOR_ID)
          .anchor("bottom_left")
          .open(this.roster !== null)
          .on_open_change((open, cx) => this.setUsageOpen(open, cx))
          .trigger(trigger)
          .content(
            this.roster ? (
              <div mb={BottomStatusBarUI.USAGE_POPOVER__MARGIN_PX}>
                {this.roster.render({
                  active: this.usage.isUsageRefreshPending,
                  request: (cx) => this.usage.refreshUsage(cx, true),
                })}
              </div>
            ) : (
              <div />
            ),
          )
      : trigger;
    return (
      <h_flex
        flex_1
        min_w={0}
        on_size_change={({ width }, cx) => this.measureUsageWidth(width, cx)}
        items_center
        gap={BottomStatusBarUI.USAGE_CLUSTER__GAP_PX}
      >
        {control}
        {this.refreshUsageButton(t, drawn.length > 0)}
      </h_flex>
    );
  }

  private setUsageOpen(open: boolean, cx: Cx): void {
    if (open === (this.roster !== null)) return;
    this.roster?.close();
    this.roster = open
      ? new UsagePopover("", "usage-roster", (eventCx) => this.setUsageOpen(false, eventCx))
      : null;
    cx.notify();
  }

  refreshUsageButton(t: StatusTheme, visible: boolean): NativeElement {
    if (!visible) return <div />;
    const button = (
      <Button
        id={BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID}
        on_size_change={({ width }, cx) => this.measureUsagePart("refresh", width, cx)}
        flex_none
        flex
        px={BottomStatusBarUI.REFRESH_USAGE_BUTTON__PADDING_X_PX}
        py={BottomStatusBarUI.REFRESH_USAGE_BUTTON__PADDING_Y_PX}
        rounded={BottomStatusBarUI.REFRESH_USAGE_BUTTON__RADIUS_PX}
        items_center
        justify_center
        role="button"
        accessibility_label={USAGE_LINE_COPY.refresh}
        cursor_pointer
        hover={footerControlHover}
        on_click={(_event, clickCx) => {
          setShared(
            BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY,
            Number(shared(BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY) ?? 0) + 1,
          );
          this.usage.consumeRefreshRequest(clickCx);
        }}
      >
        {refreshIcon(t, this.usage.isUsageRefreshPending)}
      </Button>
    );
    return hoverTooltip(button, USAGE_ROSTER_COPY.refreshTooltip, {
      id: BOTTOM_STATUS_BAR__REFRESH_USAGE_TOOLTIP_ID,
      arrow: this.refreshTooltipArrow,
    });
  }

  maintenanceGroup(t: StatusTheme): NativeElement {
    const up = updates();
    const hosts = hostSummary();

    return (
      <h_flex gap={BottomStatusBarUI.MAINTENANCE_GROUP__GAP_PX} items_center>
        {up.core.updating &&
          maintenanceSegment(
            t,
            BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID,
            "refresh-cw",
            "Updating",
            {
              spin: true,
              on: openSettings("updates"),
            },
          )}
        {!up.core.updating &&
          Boolean(up.core.error) &&
          maintenanceSegment(
            t,
            BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID,
            "alert-circle",
            "1 server update failed",
            {
              iconColor: t.blocked,
              on: openSettings("updates"),
            },
          )}
        {hosts.known && hostsSegment(t, hosts)}
      </h_flex>
    );
  }
}
