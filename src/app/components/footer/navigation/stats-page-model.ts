import type { Color, Context, KeyEvent, NativeElement } from "gpui-kit";
import type { UsageSummary } from "@/app/models/usage-stats";
import type { SettingsAnchor } from "@/app/stores/workspace/header-state";
import type { ChartInput } from "@/app/components/footer/navigation/usage-stats-chart";

export type StatsSegmentItem = {
  id: string;
  label: string;
  accessibilityLabel: string;
  selected: boolean;
  icon?: string;
  onSelect: (cx: Context) => void;
};

export type StatsLegendEntry = { name: string; color: Color; tokens: number; share: number };

export type StatsModelRowData = {
  model: UsageSummary["models"][number];
  rank: number;
  icon: NativeElement;
  color: Color;
};

export type StatsPageModel = {
  title: string;
  status: string;
  hasAgents: boolean;
  scanning: boolean;
  summary: UsageSummary;
  viewport: {
    anchor: SettingsAnchor | null;
    zoom: number;
    currentLeft: number;
    pad: number;
    pageWidth: number;
  };
  keyboardFocus: ReturnType<Context["focus_handle"]> | undefined;
  onSizeChange: (size: { width: number }, cx: Context) => void;
  onKeyDown: (event: KeyEvent, cx: Context) => void;
  onRefresh: (cx: Context) => void;
  rangeSegments: StatsSegmentItem[];
  chartSegments: StatsSegmentItem[];
  chartInput: ChartInput | null;
  legend: StatsLegendEntry[];
  modelRows: StatsModelRowData[] | null;
};
