import { EFFORT_LABEL } from "@/settings/definitions/agent-launch-storage";

export type EffortBarSegmentData = {
  effort: string;
  label: string;
  selected: boolean;
  solo: boolean;
  pointPct: number;
  zoneLeftPct: number;
  zoneWidthPct: number;
};

export function effortHotKey(effort: string): string {
  return `effort-${effort}`;
}

export function effortPointPx(pointPct: number, trackWidthPx: number): number {
  return Math.round((pointPct / 100) * trackWidthPx * 100) / 100;
}

function pct4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function effortBarSegments(
  efforts: string[],
  selectedEffort: string | null | undefined,
): EffortBarSegmentData[] {
  const count = efforts.length;
  return efforts.map((effort, index) => {
    let pointPct = 50;
    let zoneLeftPct = 0;
    let zoneWidthPct = 100;
    if (count > 1) {
      pointPct = pct4((index / (count - 1)) * 100);
      if (index === 0) {
        zoneWidthPct = pct4(50 / (count - 1));
      } else if (index === count - 1) {
        zoneLeftPct = pct4(((2 * index - 1) / (2 * (count - 1))) * 100);
        zoneWidthPct = pct4(50 / (count - 1));
      } else {
        zoneLeftPct = pct4(((2 * index - 1) / (2 * (count - 1))) * 100);
        zoneWidthPct = pct4(100 / (count - 1));
      }
    }
    return {
      effort,
      label: EFFORT_LABEL[effort] ?? effort,
      selected: effort === selectedEffort,
      solo: count === 1,
      pointPct,
      zoneLeftPct,
      zoneWidthPct,
    };
  });
}
