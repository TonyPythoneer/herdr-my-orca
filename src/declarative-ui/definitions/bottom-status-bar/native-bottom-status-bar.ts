import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR,
  PRODUCT_ASSET__PANELS_TOP_LEFT_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
  PRODUCT_ASSET__TRIANGLE_ALERT_SVG,
} from "../../../config/definitions/product-assets.js";
import { BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS } from "../../../config/definitions/bottom-status-bar-assets.js";
import {
  BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID,
  BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID,
  BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID,
  BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID,
  BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID,
  BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID,
} from "../../../config/definitions/ui-ids/bottom-status-bar-ids.js";
import { View, div, image, svg, type Color, type NativeElement } from "gpui-kit";
import { h_flex } from "gpui-base";
import { keys, machines, run, shared, theme, updates } from "herdr";
import { themeColor } from "../../extensions/theme-color.js";
import * as BottomStatusBarUI from "../../../config/ui-settings/bottom-status-bar-layout.js";
import { SPINNER__PERIOD_MS } from "../../../config/ui-settings/primitives/ui-settings.js";
import { STATUS_BAR_PROVIDER_LOGO_ICONS } from "../../../config/definitions/status-bar-provider-logo-icons.js";
import { StatusUsageCoordinator } from "../../../composables/bottom-status-bar/status-polling.js";
import { WorktreeFollow } from "../../../composables/bottom-status-bar/worktree-follow.js";
import type { Cx } from "../../../services/worktrees/follow-terminal.js";
import {
  formatBucketChipLabel,
  getTightestUsageBucket,
  type UsageReading,
} from "../../../services/usage/usage.js";
import {
  formatUsageDetailParts,
  visibleUsageReadings,
  type UsageDetailPart,
} from "../../../services/usage/usage-sources.js";

export type { Cx } from "../../../services/worktrees/follow-terminal.js";
import { MOD__ORCA_FLOATING_WORKSPACE_ID } from "../../../config/definitions/mod-ids.js";

const letterFor = (provider: string): string => (provider.trim()[0] ?? "?").toUpperCase();

function sharedAsset(path: string): string {
  return (
    BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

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

type SegmentOptions = { muted?: boolean; on?: () => void; iconColor?: Color; spin?: boolean };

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
  opts: SegmentOptions = {},
): NativeElement {
  return h_flex()
    .id(id)
    .gap(BottomStatusBarUI.MAINTENANCE_SEGMENT__GAP_PX)
    .px(BottomStatusBarUI.MAINTENANCE_SEGMENT__PADDING_X_PX)
    .py(BottomStatusBarUI.MAINTENANCE_SEGMENT__PADDING_Y_PX)
    .rounded(BottomStatusBarUI.MAINTENANCE_SEGMENT__RADIUS_PX)
    .items_center()
    .text_size(BottomStatusBarUI.MAINTENANCE_SEGMENT__TEXT_SIZE_PX)
    .text_color(opts.muted ? t.muted : t.foreground)
    .when(Boolean(opts.on), (el) =>
      el
        .role("button")
        .accessibility_label(label)
        .tooltip(label)
        .cursor_pointer()
        .hover((s) =>
          s.bg(BottomStatusBarUI.INTERACTIVE_CONTROL__HOVER_COLOR).text_color(t.foreground),
        )
        .on_click(() => opts.on?.()),
    )
    .child(
      svg(
        iconName === "refresh-cw"
          ? PRODUCT_ASSET__REFRESH_CW_SVG
          : sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${iconName}.svg`),
      )
        .size(BottomStatusBarUI.MAINTENANCE_SEGMENT__ICON_SIZE_PX)
        .flex_none()
        .text_color(opts.iconColor ?? t.muted)
        .when(Boolean(opts.spin), (el) => el.spin(SPINNER__PERIOD_MS)),
    )
    .child(label);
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

function floatingWorkspaceTrigger(t: StatusTheme): NativeElement {
  const floatOpen = shared(`${MOD__ORCA_FLOATING_WORKSPACE_ID}.open`) === true;
  const floatAttention = !floatOpen && shared(`${MOD__ORCA_FLOATING_WORKSPACE_ID}.attention`) === true;
  const floatLabel = floatOpen ? "Minimize Floating Workspace" : "Show Floating Workspace";
  const floatChord =
    (keys() ?? []).find((k) => k.action === `${MOD__ORCA_FLOATING_WORKSPACE_ID}.toggle`)?.keys ?? "";
  return div()
    .id(BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID)
    .relative()
    .size(BottomStatusBarUI.FLOATING_WORKSPACE_TRIGGER__SIZE_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(BottomStatusBarUI.FLOATING_WORKSPACE_TRIGGER__RADIUS_PX)
    .border_1()
    .border_color(t.border)
    .bg(t.raised)
    .text_color(t.foreground)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .role("button")
    .accessibility_label(floatAttention ? `${floatLabel}, new activity` : floatLabel)
    .tooltip(floatChord ? `${floatLabel} (${floatChord})` : floatLabel)
    .on_click(() => run(`${MOD__ORCA_FLOATING_WORKSPACE_ID}.toggle`))
    .child(
      svg(PRODUCT_ASSET__PANELS_TOP_LEFT_SVG)
        .size(BottomStatusBarUI.FLOATING_WORKSPACE_TRIGGER__ICON_SIZE_PX)
        .flex_none(),
    )
    .when(floatAttention, (el) =>
      el.child(
        div()
          .absolute()
          .top(BottomStatusBarUI.FLOATING_WORKSPACE_ATTENTION_BADGE__TOP_PX)
          .right(BottomStatusBarUI.FLOATING_WORKSPACE_ATTENTION_BADGE__RIGHT_PX)
          .size(BottomStatusBarUI.FLOATING_WORKSPACE_ATTENTION_BADGE__SIZE_PX)
          .rounded_full()
          .flex_none()
          .bg(BottomStatusBarUI.FLOATING_WORKSPACE_ATTENTION_BADGE__COLOR)
          .border_1()
          .border_color(t.raised),
      ),
    );
}

function providerLogoIcon(t: StatusTheme, provider: string, size: number): NativeElement {
  const m = STATUS_BAR_PROVIDER_LOGO_ICONS[provider];
  if (m?.image)
    return image(sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`))
      .w(size)
      .h(size)
      .flex_none()
      .rounded(BottomStatusBarUI.PROVIDER_LOGO_ICON__IMAGE_RADIUS_PX);
  if (m)
    return svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`))
      .size(size)
      .flex_none();
  return div()
    .size(size)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .text_size(BottomStatusBarUI.PROVIDER_LOGO_ICON__INITIAL_TEXT_SIZE_PX)
    .text_color(t.muted)
    .child(letterFor(provider));
}

const usageBar = (t: StatusTheme, usedPercent: number): NativeElement => {
  const segmentPercent = 100 / BottomStatusBarUI.USAGE_BAR__SEGMENT_COUNT;
  return h_flex()
    .w(BottomStatusBarUI.USAGE_BAR__WIDTH_PX)
    .h(BottomStatusBarUI.USAGE_BAR__HEIGHT_PX)
    .flex_none()
    .gap(BottomStatusBarUI.USAGE_BAR__SEGMENT_GAP_PX)
    .children(
      Array.from({ length: BottomStatusBarUI.USAGE_BAR__SEGMENT_COUNT }, (_, i) =>
        div()
          .flex_1()
          .h(BottomStatusBarUI.USAGE_BAR__HEIGHT_PX)
          .rounded(BottomStatusBarUI.USAGE_BAR__SEGMENT_RADIUS_PX)
          .bg(t.raised)
          .child(
            div()
              .h(BottomStatusBarUI.USAGE_BAR__HEIGHT_PX)
              .rounded(BottomStatusBarUI.USAGE_BAR__SEGMENT_RADIUS_PX)
              .bg(t.foreground)
              .w(
                `${Math.min(100, Math.max(0, (usedPercent - i * segmentPercent) * (100 / segmentPercent)))}%`,
              ),
          ),
      ),
    );
};

function detailPart([pct, rest]: UsageDetailPart): NativeElement {
  const badge: NativeElement[] =
    pct === null
      ? []
      : [
          div()
            .px(BottomStatusBarUI.USAGE_PERCENT_BADGE__PADDING_X_PX)
            .py(BottomStatusBarUI.USAGE_PERCENT_BADGE__PADDING_Y_PX)
            .line_height(BottomStatusBarUI.USAGE_PERCENT_BADGE__LINE_HEIGHT_RATIO)
            .rounded_full()
            .bg(BottomStatusBarUI.USAGE_PERCENT_BADGE__BACKGROUND_COLOR)
            .text_color(BottomStatusBarUI.USAGE_PERCENT_BADGE__TEXT_COLOR)
            .child(pct),
        ];
  return h_flex()
    .gap(BottomStatusBarUI.USAGE_DETAIL_PART__GAP_PX)
    .items_center()
    .children(badge)
    .child(div().child(rest));
}

function usageDetailChip(t: StatusTheme, reading: UsageReading): NativeElement {
  const first = reading.buckets[0];
  const parts = formatUsageDetailParts(reading);
  return h_flex()
    .gap(BottomStatusBarUI.USAGE_DETAIL_CHIP__GAP_PX)
    .items_center()
    .child(providerLogoIcon(t, reading.provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX))
    .children(first ? [usageBar(t, first.usedPercent)] : [])
    .child(
      h_flex()
        .gap(BottomStatusBarUI.USAGE_DETAIL_CHIP__PART_GAP_PX)
        .items_center()
        .text_color(t.foreground)
        .children(
          parts.flatMap((x, i) =>
            i ? [div().text_color(t.muted).child("·"), detailPart(x)] : [detailPart(x)],
          ),
        ),
    );
}

function usageChip(t: StatusTheme, reading: UsageReading): NativeElement {
  if (reading.detail) {
    const view = usageDetailChip(t, reading);
    return reading.tooltip ? view.tooltip(reading.tooltip) : view;
  }
  const tightest = reading.status === "ok" ? getTightestUsageBucket(reading.buckets) : null;
  if (tightest) {
    return h_flex()
      .gap(BottomStatusBarUI.USAGE_CHIP__GAP_PX)
      .items_center()
      .child(providerLogoIcon(t, reading.provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX))
      .child(
        div()
          .text_color(t.foreground)
          .child(`${tightest.usedPercent}% ${formatBucketChipLabel(tightest)}`),
      );
  }
  return h_flex()
    .gap(BottomStatusBarUI.USAGE_ERROR_CHIP__GAP_PX)
    .items_center()
    .text_color(t.muted)
    .child(providerLogoIcon(t, reading.provider, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX))
    .child(
      svg(PRODUCT_ASSET__TRIANGLE_ALERT_SVG)
        .size(BottomStatusBarUI.USAGE_ERROR_CHIP__ICON_SIZE_PX)
        .flex_none()
        .text_color(t.muted),
    )
    .child(div().text_size(BottomStatusBarUI.USAGE_ERROR_CHIP__TEXT_SIZE_PX).child(reading.label));
}

export default class BottomStatusBar extends View {
  usage = new StatusUsageCoordinator();
  worktreeFollow = new WorktreeFollow();

  init(_props: unknown, cx: Cx): void {
    this.usage.start(cx, (jobCx) => this.worktreeFollow.start(jobCx));
  }

  close(): void {
    this.usage.stop();
    this.worktreeFollow.stop();
  }

  render(): NativeElement {
    const t = statusTheme();
    const readings = this.usage.readings;
    const drawn = visibleUsageReadings(readings, this.usage.gatewayUsage);

    return h_flex()
      .w_full()
      .h(BottomStatusBarUI.BOTTOM_STATUS_BAR__HEIGHT_PX)
      .min_h(BottomStatusBarUI.BOTTOM_STATUS_BAR__HEIGHT_PX)
      .flex_none()
      .pl(0)
      .pr(BottomStatusBarUI.BOTTOM_STATUS_BAR__PADDING_RIGHT_PX)
      .gap(BottomStatusBarUI.BOTTOM_STATUS_BAR__GAP_PX)
      .items_center()
      .bg(t.surface)
      .border_t(BottomStatusBarUI.BOTTOM_STATUS_BAR__TOP_BORDER_PX)
      .border_color(t.border)
      .text_size(BottomStatusBarUI.BOTTOM_STATUS_BAR__TEXT_SIZE_PX)
      .text_color(t.foreground)
      .child(this.usageCluster(t, readings, drawn))
      .child(this.maintenanceGroup(t));
  }

  usageCluster(
    t: StatusTheme,
    readings: UsageReading[] | null,
    drawn: UsageReading[],
  ): NativeElement {
    return h_flex()
      .flex_1()
      .min_w(0)
      .items_center()
      .gap(BottomStatusBarUI.USAGE_CLUSTER__GAP_PX)
      .child(
        h_flex()
          .gap(BottomStatusBarUI.USAGE_CLUSTER__ITEM_GAP_PX)
          .items_center()
          .px(BottomStatusBarUI.USAGE_CLUSTER__PADDING_X_PX)
          .py(BottomStatusBarUI.USAGE_CLUSTER__PADDING_Y_PX)
          .rounded(BottomStatusBarUI.USAGE_CLUSTER__RADIUS_PX)
          .text_size(BottomStatusBarUI.USAGE_CLUSTER__TEXT_SIZE_PX)
          .role("button")
          .cursor_pointer()
          .hover((s) => s.bg(BottomStatusBarUI.INTERACTIVE_CONTROL__HOVER_COLOR))
          .when(drawn.length > 0 || readings === null, (el) =>
            el.child(div().text_color(t.muted).child("Used")),
          )
          .when(readings === null, (el) =>
            el.children(
              ["antigravity", "omp"].map((p) =>
                h_flex()
                  .gap(BottomStatusBarUI.USAGE_PENDING_CHIP__GAP_PX)
                  .items_center()
                  .text_color(t.muted)
                  .child(providerLogoIcon(t, p, BottomStatusBarUI.PROVIDER_LOGO_ICON__SIZE_PX))
                  .child(div().child("···")),
              ),
            ),
          )
          .children(drawn.map((reading) => usageChip(t, reading))),
      )
      .child(this.refreshUsageButton(t));
  }

  refreshUsageButton(t: StatusTheme): NativeElement {
    return h_flex()
      .id(BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID)
      .px(BottomStatusBarUI.REFRESH_USAGE_BUTTON__PADDING_X_PX)
      .py(BottomStatusBarUI.REFRESH_USAGE_BUTTON__PADDING_Y_PX)
      .rounded(BottomStatusBarUI.REFRESH_USAGE_BUTTON__RADIUS_PX)
      .items_center()
      .justify_center()
      .role("button")
      .accessibility_label("Refresh rate limits")
      .tooltip("Refresh usage data")
      .cursor_pointer()
      .hover((s) => s.bg(BottomStatusBarUI.INTERACTIVE_CONTROL__HOVER_COLOR))
      .on_click((_event, clickCx) => this.usage.refreshUsage(clickCx, true))
      .child(
        svg(PRODUCT_ASSET__REFRESH_CW_SVG)
          .size(BottomStatusBarUI.REFRESH_USAGE_BUTTON__ICON_SIZE_PX)
          .flex_none()
          .text_color(t.muted)
          .when(this.usage.isRefreshing, (el) =>
            el.spin(SPINNER__PERIOD_MS).text_color(t.foreground),
          ),
      );
  }

  maintenanceGroup(t: StatusTheme): NativeElement {
    const up = updates();
    const hosts = hostSummary();

    return h_flex()
      .gap(BottomStatusBarUI.MAINTENANCE_GROUP__GAP_PX)
      .items_center()
      .when(up.core.updating, (el) =>
        el.child(
          maintenanceSegment(
            t,
            BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID,
            "refresh-cw",
            "Updating",
            {
              spin: true,
              on: openSettings("updates"),
            },
          ),
        ),
      )
      .when(!up.core.updating && Boolean(up.core.error), (el) =>
        el.child(
          maintenanceSegment(
            t,
            BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID,
            "alert-circle",
            "1 server update failed",
            {
              iconColor: t.blocked,
              on: openSettings("updates"),
            },
          ),
        ),
      )
      .when(Boolean(up.app.ready), (el) =>
        el.child(
          maintenanceSegment(
            t,
            BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID,
            "circle-check",
            "Update ready",
            {
              iconColor: t.done,
              on: openSettings("updates"),
            },
          ),
        ),
      )
      .when(hosts.known, (el) => el.child(hostsSegment(t, hosts)))
      .child(floatingWorkspaceTrigger(t));
  }
}
