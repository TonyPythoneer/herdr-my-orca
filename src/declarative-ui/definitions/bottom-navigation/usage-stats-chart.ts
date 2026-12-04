import {
  div,
  PathBuilder,
  type Color,
  type Context,
  type MouseMoveEvent,
  type NativeElement,
  type Window as GpuiWindow,
} from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { USAGE_STATS__CHART_ID } from "../../../config/definitions/ui-ids/usage-stats-ids.js";
import {
  USAGE_STATS__CHART_AXIS_HEIGHT_PX,
  USAGE_STATS__CHART_AXIS_WIDTH_PX,
  USAGE_STATS__CHART_FILL_ALPHA,
  USAGE_STATS__CHART_GRID_LINES,
  USAGE_STATS__CHART_HEIGHT_PX,
  USAGE_STATS__CHART_LINE_PX,
  USAGE_STATS__RADIUS_PX,
  USAGE_STATS__SMALL_TEXT_PX,
  USAGE_STATS__TOOLTIP_WIDTH_PX,
} from "../../../config/ui-settings/usage-stats-layout.js";
import { fadeColor } from "../../extensions/theme-color.js";
import {
  formatCompactTokens,
  niceAxisMax,
  type UsageBucket,
} from "../../../services/usage/usage-stats.js";

type Percent = `${number}%`;

export type CurveSegment = readonly [
  Percent,
  Percent,
  Percent,
  Percent,
  Percent,
  Percent,
  Percent,
  Percent,
];
export type ChartSeries = { agent: string; color: Color; values: readonly number[] };
export type ChartTheme = {
  border: Color;
  muted: Color;
  dim: Color;
  foreground: Color;
  popover: Color;
};
export type ChartHover = {
  index: number | null;
  set(index: number | null, cx: Context): void;
};
export type ChartTooltipRow = { agent: string; label: string; icon: NativeElement; value: number };

const pct = (value: number): Percent => `${Math.round(value * 1000) / 1000}%`;

export function monotoneSegments(values: readonly number[], max: number): CurveSegment[] {
  const n = values.length;
  if (n < 2 || !(max > 0)) return [];
  const dx = 100 / (n - 1);
  const ys = values.map((value) => 100 - (Math.max(0, value) / max) * 100);
  const slopes = ys.slice(1).map((y, i) => (y - ys[i]) / dx);
  const tangents = ys.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === n - 1) return slopes[n - 2];
    return slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  });
  slopes.forEach((slope, i) => {
    if (slope === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      return;
    }
    const a = tangents[i] / slope;
    const b = tangents[i + 1] / slope;
    const h = Math.hypot(a, b);
    if (h > 3) {
      tangents[i] = (3 * a * slope) / h;
      tangents[i + 1] = (3 * b * slope) / h;
    }
  });
  return slopes.map((_, i) => {
    const x0 = i * dx;
    const x1 = (i + 1) * dx;
    return [
      pct(x0),
      pct(ys[i]),
      pct(x0 + dx / 3),
      pct(ys[i] + (tangents[i] * dx) / 3),
      pct(x1 - dx / 3),
      pct(ys[i + 1] - (tangents[i + 1] * dx) / 3),
      pct(x1),
      pct(ys[i + 1]),
    ] as const;
  });
}

function seriesPaths(series: ChartSeries, max: number, hostWindow: GpuiWindow): NativeElement[] {
  const segments = monotoneSegments(series.values, max);
  if (!segments.length) return [];
  const area = PathBuilder.fill().move_to("0%", "100%").line_to(segments[0][0], segments[0][1]);
  const line = PathBuilder.stroke(USAGE_STATS__CHART_LINE_PX).move_to(
    segments[0][0],
    segments[0][1],
  );
  for (const [, , c1x, c1y, c2x, c2y, x, y] of segments) {
    area.cubic_bezier_to(x, y, c1x, c1y, c2x, c2y);
    line.cubic_bezier_to(x, y, c1x, c1y, c2x, c2y);
  }
  area.line_to("100%", "100%").close();
  const layer = (path: NativeElement): NativeElement => path.absolute().inset_0();
  return [
    layer(
      hostWindow.paint_path(area.build(), fadeColor(series.color, USAGE_STATS__CHART_FILL_ALPHA)),
    ),
    layer(hostWindow.paint_path(line.build(), series.color)),
  ];
}

function gridLine(top: Percent, label: string, t: ChartTheme): NativeElement {
  return h_flex()
    .absolute()
    .left(0)
    .right(0)
    .top(top)
    .items_center()
    .child(
      div()
        .w(USAGE_STATS__CHART_AXIS_WIDTH_PX)
        .pr(10)
        .flex()
        .justify_end()
        .text_size(USAGE_STATS__SMALL_TEXT_PX)
        .text_color(t.muted)
        .child(label),
    )
    .child(div().flex_1().h(1).bg(fadeColor(t.border, 0.9)));
}

function tooltip(title: string, rows: readonly ChartTooltipRow[], t: ChartTheme): NativeElement {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const line = (icon: NativeElement | null, label: string, value: number, strong = false) =>
    h_flex()
      .gap(8)
      .items_center()
      .when(Boolean(icon), (el) => el.child(icon as NativeElement))
      .child(
        div()
          .flex_1()
          .text_color(strong ? t.foreground : t.muted)
          .child(label),
      )
      .child(div().text_color(t.foreground).child(formatCompactTokens(value)));
  return v_flex()
    .w(USAGE_STATS__TOOLTIP_WIDTH_PX)
    .p(12)
    .gap(6)
    .rounded(USAGE_STATS__RADIUS_PX + 4)
    .border_1()
    .border_color(t.border)
    .bg(t.popover)
    .text_size(13)
    .child(div().text_color(t.muted).child(title))
    .children(rows.map((row) => line(row.icon, row.label, row.value)))
    .child(div().h(1).bg(t.border))
    .child(line(null, "Total", total, true));
}

type ChartInput = {
  buckets: readonly UsageBucket[];
  series: readonly ChartSeries[];
  hover: ChartHover;
  tooltipRows: (bucket: UsageBucket) => ChartTooltipRow[];
  t: ChartTheme;
};

const PLOT_HEIGHT = USAGE_STATS__CHART_HEIGHT_PX - USAGE_STATS__CHART_AXIS_HEIGHT_PX;

function hoverLayer(input: ChartInput, last: number): (el: NativeElement) => NativeElement {
  const { buckets, hover, tooltipRows, t } = input;
  const hovered = hover.index !== null ? buckets[hover.index] : undefined;
  const x = last > 0 ? ((hover.index ?? 0) / last) * 100 : 0;
  return (el) =>
    !hovered
      ? el
      : el.child(div().absolute().top(0).bottom(0).left(pct(x)).w(1).bg(t.dim)).child(
          div()
            .absolute()
            .top(0)
            .when(x > 50, (tip) => tip.right(pct(100 - x)))
            .when(x <= 50, (tip) => tip.left(pct(x)))
            .mx(10)
            .child(tooltip(hovered.label, tooltipRows(hovered), t)),
        );
}

function plotArea(input: ChartInput, max: number): NativeElement {
  const { buckets, series, hover } = input;
  const hostWindow = globalThis.window as unknown as GpuiWindow;
  const last = buckets.length - 1;
  const plot = div()
    .id(USAGE_STATS__CHART_ID)
    .relative()
    .flex_1()
    .h(PLOT_HEIGHT)
    .on_mouse_move((event: MouseMoveEvent, cx: Context) => {
      const width = event.bounds.width;
      if (!(width > 0) || last < 0) return;
      const next = Math.max(0, Math.min(last, Math.round((event.local_position.x / width) * last)));
      if (next !== hover.index) hover.set(next, cx);
    })
    .on_hover((inside: boolean, cx: Context) => {
      if (!inside && hover.index !== null) hover.set(null, cx);
    })
    .children(
      [...series]
        .sort((a, b) => Math.max(...b.values) - Math.max(...a.values))
        .flatMap((s) => seriesPaths(s, max, hostWindow)),
    );
  return hoverLayer(input, last)(plot);
}

function xLabels(buckets: readonly UsageBucket[], t: ChartTheme): NativeElement {
  const last = buckets.length - 1;
  const labels = [0, Math.floor(last / 2), last].filter(
    (i, at, all) => i >= 0 && all.indexOf(i) === at,
  );
  return h_flex()
    .h(USAGE_STATS__CHART_AXIS_HEIGHT_PX)
    .pl(USAGE_STATS__CHART_AXIS_WIDTH_PX)
    .items_end()
    .justify_between()
    .text_size(USAGE_STATS__SMALL_TEXT_PX)
    .text_color(t.muted)
    .children(labels.map((i) => div().child((buckets[i]?.label ?? "").toUpperCase())));
}

export function usageChart(input: ChartInput): NativeElement {
  const steps = USAGE_STATS__CHART_GRID_LINES;
  const max = niceAxisMax(Math.max(0, ...input.series.flatMap((s) => s.values)), steps);
  return v_flex()
    .w_full()
    .child(
      div()
        .relative()
        .w_full()
        .h(PLOT_HEIGHT)
        .children(
          Array.from({ length: steps + 1 }, (_, i) =>
            gridLine(pct(100 - (i / steps) * 100), formatCompactTokens((max / steps) * i), input.t),
          ),
        )
        .child(
          h_flex()
            .absolute()
            .inset_0()
            .child(div().w(USAGE_STATS__CHART_AXIS_WIDTH_PX).flex_none())
            .child(plotArea(input, max)),
        ),
    )
    .child(xLabels(input.buckets, input.t));
}
