import {
  PathBuilder,
  type Color,
  type Context,
  type NativeElement,
  type Window as GpuiWindow,
} from "gpui-kit";
import {
  USAGE_STATS__CHART_FILL_ALPHA,
  USAGE_STATS__CHART_LINE_PX,
} from "@/settings/ui-settings/usage-stats-layout";
import { fadeColor } from "@/app/runtime/theme-color";
import type { UsageBucket } from "@/app/models/usage-stats";

export type ChartKind = "line" | "bar";
export type Percent = `${number}%`;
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
export type ChartHover = {
  index: number | null;
  set(index: number | null, cx: Context): void;
};
export type ChartTooltipRow = {
  agent: string;
  label: string;
  icon: NativeElement;
  value: number;
  share: number | undefined;
};
export type ChartInput = {
  buckets: readonly UsageBucket[];
  series: readonly ChartSeries[];
  kind: ChartKind;
  hover: ChartHover;
  tooltipRows: (bucket: UsageBucket) => ChartTooltipRow[];
};

export function pct(value: number): Percent {
  return `${Math.round(value * 1000) / 1000}%`;
}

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

export function seriesPaths(
  series: ChartSeries,
  max: number,
  hostWindow: GpuiWindow,
): NativeElement[] {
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
