export const USAGE_STATS__DIALOG_WIDTH_SHARE = 0.86;
export const USAGE_STATS__DIALOG_HEIGHT_SHARE = 0.88;
export const USAGE_STATS__CONTENT_MAX_WIDTH_PX = 760;
export const USAGE_STATS__PAGE_TITLE_PX = 20;
export const USAGE_STATS__HEADER_HEIGHT_PX = 52;
export const USAGE_STATS__SECTION_GAP_PX = 36;
export const USAGE_STATS__TEXT_PX = 13;
export const USAGE_STATS__SMALL_TEXT_PX = 12;
export const USAGE_STATS__TITLE_PX = 15;
export const USAGE_STATS__HERO_PX = 40;
export const USAGE_STATS__VALUE_PX = 18;
export const USAGE_STATS__ICON_PX = 16;
export const USAGE_STATS__DOT_PX = 8;
export const USAGE_STATS__CHART_BAR_GAP_PX = 2;
export const USAGE_STATS__CHART_BAR_RADIUS_PX = 2;
export const USAGE_STATS__CHART_DOT_PX = 8;
export const USAGE_STATS__CHART_LEGEND_GAP_PX = 16;
export const USAGE_STATS__CHART_LEGEND_SWATCH_PX = 8;
export const USAGE_STATS__CHART_HEIGHT_PX = 260;
export const USAGE_STATS__CHART_AXIS_WIDTH_PX = 52;
export const USAGE_STATS__CHART_AXIS_HEIGHT_PX = 24;
export const USAGE_STATS__CHART_LINE_PX = 2;
export const USAGE_STATS__CHART_FILL_ALPHA = 0.16;
export const USAGE_STATS__CHART_GRID_LINES = 3;
export const USAGE_STATS__TOOLTIP_WIDTH_PX = 256;
export const USAGE_STATS__TOOLTIP_ROW_HEIGHT_PX = 22;
export const USAGE_STATS__TOOLTIP_SHARE_WIDTH_PX = 56;
export const USAGE_STATS__TOOLTIP_TOKENS_WIDTH_PX = 52;
export const USAGE_STATS__TOOLTIP_COLUMN_GAP_PX = 8;
export const USAGE_STATS__SEGMENT_ICON_PX = 14;
export const USAGE_STATS__TOTALS_GAP_PX = 12;

export const USAGE_STATS__TYPE_BAR_HEIGHT_PX = 8;
export const USAGE_STATS__TYPE_BAR_GAP_PX = 2;
export const USAGE_STATS__TYPE_BAR_RADIUS_PX = 2;
export const USAGE_STATS__TYPE_BAR_MIN_SEGMENT_PX = 4;
export const USAGE_STATS__TYPE_LEGEND_SWATCH_PX = 8;
export const USAGE_STATS__TYPE_LEGEND_GAP_PX = 16;
export const USAGE_STATS__ROW_HEIGHT_PX = 44;
export const USAGE_STATS__SHARE_BAR_HEIGHT_PX = 2;
export const USAGE_STATS__SHARE_BAR_MAX_WIDTH_PX = 320;
export const USAGE_STATS__RADIUS_PX = 8;

export const USAGE_STATS__PROVIDER_COLORS: Readonly<Record<string, string>> = {
  claude: "#d97757",
  codex: "foreground",
  opencode: "#6b9ac4",
  pi: "#8b5cf6",
  omp: "#4fb286",
  freebuff: "#22c55e",
};

export const USAGE_STATS__TYPE_ALPHAS = [0.62, 0.3, 0.66, 0.95] as const;
export const USAGE_STATS__CHART_PLOT_HEIGHT_PX =
  USAGE_STATS__CHART_HEIGHT_PX - USAGE_STATS__CHART_AXIS_HEIGHT_PX;
