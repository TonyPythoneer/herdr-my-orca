import { type Color, type Context, type NativeElement } from "gpui-kit";
import { props, setShared, shared, theme } from "herdr";
import {
  PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_DOWN_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
} from "@/config/definitions/product-assets";
import {
  USAGE_STATS__DEFAULT_RANGE,
  USAGE_STATS__OVERLAY_KEY,
  USAGE_STATS__RANGE_LABELS,
  USAGE_STATS__RANGES,
  type UsageStatsRange,
} from "@/config/definitions/usage-stats-storage";
import {
  USAGE_STATS__BREAKDOWN_DAY_TAB_ID,
  USAGE_STATS__BREAKDOWN_MODEL_TAB_ID,
  USAGE_STATS__DIALOG_ID,
  USAGE_STATS__PROVIDER_MENU_ID,
  USAGE_STATS__PROVIDER_OPTION_ID_PREFIX,
  USAGE_STATS__PROVIDER_TRIGGER_ID,
  USAGE_STATS__RANGE_MENU_ID,
  USAGE_STATS__RANGE_OPTION_ID_PREFIX,
  USAGE_STATS__RANGE_TRIGGER_ID,
  USAGE_STATS__REFRESH_BUTTON_ID,
  USAGE_STATS__SCROLL_ID,
} from "@/config/definitions/ui-ids/usage-stats-ids";
import {
  USAGE_STATS__DOT_PX,
  USAGE_STATS__HEADER_HEIGHT_PX,
  USAGE_STATS__HERO_PX,
  USAGE_STATS__ICON_PX,
  USAGE_STATS__MENU_WIDTH_PX,
  USAGE_STATS__PADDING_X_PX,
  USAGE_STATS__PROVIDER_COLORS,
  USAGE_STATS__RADIUS_PX,
  USAGE_STATS__ROW_HEIGHT_PX,
  USAGE_STATS__SECTION_GAP_PX,
  USAGE_STATS__SHARE_BAR_HEIGHT_PX,
  USAGE_STATS__SHARE_BAR_MAX_WIDTH_PX,
  USAGE_STATS__SUMMARY_WIDTH_PX,
  USAGE_STATS__TEXT_PX,
  USAGE_STATS__TITLE_PX,
  USAGE_STATS__TYPE_ALPHAS,
  USAGE_STATS__TYPE_BAR_GAP_PX,
  USAGE_STATS__TYPE_BAR_HEIGHT_PX,
  USAGE_STATS__TYPE_BAR_MIN_SEGMENT_PX,
  USAGE_STATS__TYPE_BAR_RADIUS_PX,
  USAGE_STATS__TYPE_LEGEND_GAP_PX,
  USAGE_STATS__TYPE_LEGEND_SWATCH_PX,
  USAGE_STATS__VALUE_PX,
} from "@/config/ui-settings/usage-stats-layout";
import {
  emptyUsageCache,
  formatCompactTokens,
  formatShare,
  summarizeUsage,
  type UsageSummary,
} from "@/models/usage-stats";
import { readUsageCache, type StoredUsage } from "@/apis/system/usage-stats-scan";
import {
  enabledUsageAgents,
  refreshUsage,
  type UsageAgent,
} from "@/ui/regions/bottom-navigation/usage-stats-refresh";
import { sharedEnabledAgents } from "@/stores/agent/switches";
import { fadeColor, themeColor } from "@/ui/runtime/theme-color";
import { IconButton } from "@/ui/components/icon-button";
import { logoIcon } from "@/ui/components/logo-icon";
import { usageChart, type ChartTheme } from "@/ui/regions/bottom-navigation/usage-stats-chart";

const ALL_PROVIDERS = "all";
type Breakdown = "model" | "day";
type Menu = "range" | "provider";
type DropdownIds = readonly [string, string];
type StatsTheme = ChartTheme & {
  background: Color;
  surface: Color;
  raised: Color;
  hover: Color;
  selected: Color;
};

function usageStatsOptionId(menu: Menu, value: string): string {
  if (menu === "range") return `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}${value}`;
  return `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}${value}`;
}

const overlayId = (): string => String((props() as { overlay?: string } | null)?.overlay ?? "");

function statsHeader(
  t: StatsTheme,
  providerDropdown: NativeElement,
  rangeDropdown: NativeElement,
  refreshButton: NativeElement,
  { heightPx = USAGE_STATS__HEADER_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      h={heightPx}
      flex_none
      px={USAGE_STATS__PADDING_X_PX}
      items_center
      gap={12}
      text_size={USAGE_STATS__TITLE_PX}
    >
      <div text_color={t.muted}>Usage</div>
      <div text_color={t.dim}>/</div>
      {providerDropdown}
      <div flex_1 />
      {rangeDropdown}
      {refreshButton}
    </h_flex>
  );
}

function refreshIcon({ sizePx = USAGE_STATS__ICON_PX }: { sizePx?: number } = {}): NativeElement {
  return <svg path={PRODUCT_ASSET__REFRESH_CW_SVG} size={sizePx} />;
}

function dropdownMenu(
  t: StatsTheme,
  rows: NativeElement[],
  { widthPx = USAGE_STATS__MENU_WIDTH_PX }: { widthPx?: number } = {},
): NativeElement {
  return (
    <v_flex
      w={widthPx}
      p={4}
      gap={1}
      rounded={USAGE_STATS__RADIUS_PX + 4}
      border_1
      border_color={t.border}
      bg={t.popover}
      text_size={USAGE_STATS__TEXT_PX + 1}
    >
      {rows}
    </v_flex>
  );
}

export class StatsDialog {
  private stored: StoredUsage = { cache: emptyUsageCache(), text: null };
  private agents: UsageAgent[] = [];
  private loaded = false;
  private scanning = false;
  private closed = false;
  private range: UsageStatsRange = USAGE_STATS__DEFAULT_RANGE;
  private provider = ALL_PROVIDERS;
  private breakdown: Breakdown = "model";
  private menu: Menu | null = null;
  private hoverIndex: number | null = null;
  private memo: { key: string; summary: UsageSummary } | null = null;

  init(cx: Context): void {
    setShared(USAGE_STATS__OVERLAY_KEY, overlayId());
    cx.spawn(async (jobCx: Context) => this.load(jobCx));
  }

  close(): void {
    this.closed = true;
    if (shared(USAGE_STATS__OVERLAY_KEY) === overlayId()) setShared(USAGE_STATS__OVERLAY_KEY, null);
  }

  private async load(cx: Context): Promise<void> {
    const [stored, agents] = await Promise.all([
      readUsageCache(),
      enabledUsageAgents().catch(() => [] as UsageAgent[]),
    ]);
    this.stored = stored;
    this.agents = agents;
    this.loaded = true;
    this.memo = null;
    if (!this.closed) cx.notify();
    await this.refresh(cx);
  }

  private async refresh(cx: Context): Promise<void> {
    if (this.scanning || !this.loaded) return;
    this.scanning = true;
    if (!this.closed) cx.notify();
    try {
      this.stored = await refreshUsage(this.stored).catch(() => this.stored);
      this.memo = null;
    } finally {
      this.scanning = false;
      if (!this.closed) cx.notify();
    }
  }

  private enabled(): UsageAgent[] {
    const live = sharedEnabledAgents();
    return live ? this.agents.filter((agent) => live.has(agent.key)) : this.agents;
  }

  private shownAgents(): UsageAgent[] {
    const enabled = this.enabled();
    const picked = enabled.filter((agent) => agent.key === this.provider);
    return picked.length ? picked : enabled;
  }

  private summary(): UsageSummary {
    const agents = this.shownAgents().map((agent) => agent.key);
    const now = Date.now();
    const key = `${this.range}|${agents.join(",")}|${Math.floor(now / 3_600_000)}`;
    if (this.memo?.key !== key)
      this.memo = { key, summary: summarizeUsage(this.stored.cache, agents, this.range, now) };
    return this.memo.summary;
  }

  render(): NativeElement {
    const t = readTheme();
    const summary = this.summary();
    const hasAgents = this.enabled().length > 0;
    return (
      <v_flex
        id={USAGE_STATS__DIALOG_ID}
        size_full
        bg={t.background}
        text_color={t.foreground}
        text_size={USAGE_STATS__TEXT_PX}
      >
        {this.header(t)}
        <v_flex
          id={USAGE_STATS__SCROLL_ID}
          flex_1
          min_h={0}
          overflow_y_scroll
          px={USAGE_STATS__PADDING_X_PX * 2}
          pt={8}
          pb={USAGE_STATS__SECTION_GAP_PX}
          gap={USAGE_STATS__SECTION_GAP_PX}
        >
          <div text_color={t.muted}>{this.subtitle()}</div>
          {hasAgents && this.overview(summary, t)}
          {hasAgents && totalsSection(summary, t)}
          {hasAgents && typesSection(summary, t)}
          {hasAgents && this.breakdownSection(summary, t)}
        </v_flex>
      </v_flex>
    );
  }

  private subtitle(): string {
    if (!this.loaded) return "Reading saved usage…";
    if (!this.enabled().length)
      return "No enabled agent keeps token logs on this device. Enable Claude Code, Codex, OpenCode, Pi or OMP in Agents.";
    const names = this.shownAgents().map((agent) => agent.name);
    const list =
      names.length > 1
        ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
        : names[0];
    return `Tokens include ${list} sessions on this device.${this.scanning ? " Checking for new usage…" : ""}`;
  }

  private header(t: StatsTheme): NativeElement {
    const providerLabel =
      this.enabled().find((agent) => agent.key === this.provider)?.name ?? "All providers";
    return statsHeader(
      t,
      this.dropdown(
        "provider",
        [USAGE_STATS__PROVIDER_MENU_ID, USAGE_STATS__PROVIDER_TRIGGER_ID],
        providerLabel,
        [
          [ALL_PROVIDERS, "All providers"],
          ...this.enabled().map((a): [string, string] => [a.key, a.name]),
        ],
        t,
      ),
      this.dropdown(
        "range",
        [USAGE_STATS__RANGE_MENU_ID, USAGE_STATS__RANGE_TRIGGER_ID],
        USAGE_STATS__RANGE_LABELS[this.range],
        USAGE_STATS__RANGES.map((range): [string, string] => [
          range,
          USAGE_STATS__RANGE_LABELS[range],
        ]),
        t,
      ),
      this.refreshButton(t),
    );
  }

  private refreshButton(t: StatsTheme): NativeElement {
    return IconButton({
      id: USAGE_STATS__REFRESH_BUTTON_ID,
      label: "Check for new usage",
      icon: refreshIcon(),
      ...{
        t,
        size: 28,
        tooltip: "Check for new usage",
        disabled: this.scanning,
        onActivate: (_event, cx) => {
          cx.spawn(async (jobCx: Context) => this.refresh(jobCx));
        },
      },
    });
  }

  private choose(menu: Menu, value: string, cx: Context): void {
    if (menu === "range") {
      const range = USAGE_STATS__RANGES.find((candidate) => candidate === value);
      if (range) this.range = range;
    } else {
      this.provider = value;
    }
    this.menu = null;
    this.hoverIndex = null;
    cx.notify();
  }

  private dropdown(
    menu: Menu,
    [popoverId, triggerId]: DropdownIds,
    label: string,
    options: readonly (readonly [string, string])[],
    t: StatsTheme,
  ): NativeElement {
    const current = menu === "range" ? this.range : this.provider;
    const open = this.menu === menu;
    return (
      <Popover
        id={popoverId}
        open={open}
        anchor={menu === "range" ? "top_right" : "top_left"}
        on_open_change={(next: boolean, cx: Context) => {
          this.menu = next ? menu : null;
          cx.notify();
        }}
        trigger={dropdownTrigger(triggerId, label, open, t)}
        content={dropdownMenu(
          t,
          options.map(([value, text]) => (
            <div
              id={usageStatsOptionId(menu, value)}
              accessibility_label={text}
              px={10}
              py={6}
              rounded={USAGE_STATS__RADIUS_PX}
              cursor_pointer
              bg={value === current ? t.selected : undefined}
              hover={(s) => s.bg(t.hover)}
              on_click={(_event, cx: Context) => this.choose(menu, value, cx)}
            >
              {text}
            </div>
          )),
        )}
      />
    );
  }

  private overview(summary: UsageSummary, t: StatsTheme): NativeElement {
    const agents = new Map(this.enabled().map((agent) => [agent.key, agent]));
    return (
      <h_flex items_start gap={USAGE_STATS__SECTION_GAP_PX * 2}>
        {summaryColumn(summary, agents, t)}
        <v_flex flex_1 min_w={0} gap={16}>
          {sectionTitle(summary.hourly ? "Hourly processed tokens" : "Daily processed tokens")}
          {this.chart(summary, agents, t)}
        </v_flex>
      </h_flex>
    );
  }

  private chart(
    summary: UsageSummary,
    agents: ReadonlyMap<string, UsageAgent>,
    t: StatsTheme,
  ): NativeElement {
    return usageChart({
      buckets: summary.buckets,
      series: summary.providers.map((provider) => ({
        agent: provider.agent,
        color: providerColor(provider.agent, t),
        values: summary.buckets.map((bucket) => bucket.byAgent[provider.agent] ?? 0),
      })),
      hover: {
        index: this.hoverIndex,
        set: (index, cx) => {
          this.hoverIndex = index;
          cx.notify();
        },
      },
      tooltipRows: (bucket) =>
        summary.providers.map((provider) => ({
          agent: provider.agent,
          label: agents.get(provider.agent)?.name ?? provider.agent,
          icon: agentIcon(agents.get(provider.agent), provider.agent, t),
          value: bucket.byAgent[provider.agent] ?? 0,
        })),
      t,
    });
  }

  private breakdownSection(summary: UsageSummary, t: StatsTheme): NativeElement {
    const tab = (id: string, value: Breakdown, label: string) => (
      <div
        id={id}
        accessibility_label={`Breakdown by ${label.toLowerCase()}`}
        px={14}
        py={5}
        rounded={USAGE_STATS__RADIUS_PX}
        cursor_pointer
        text_color={this.breakdown === value ? t.foreground : t.muted}
        bg={this.breakdown === value ? t.raised : undefined}
        on_click={(_event, cx: Context) => {
          this.breakdown = value;
          cx.notify();
        }}
      >
        {label}
      </div>
    );
    const agents = new Map(this.enabled().map((agent) => [agent.key, agent]));
    return (
      <v_flex gap={12}>
        <h_flex items_center justify_between>
          <div text_size={USAGE_STATS__TITLE_PX} font_semibold>
            Breakdown
          </div>
          <h_flex p={3} gap={2} rounded={USAGE_STATS__RADIUS_PX + 3} bg={t.surface}>
            {tab(USAGE_STATS__BREAKDOWN_MODEL_TAB_ID, "model", "Model")}
            {tab(USAGE_STATS__BREAKDOWN_DAY_TAB_ID, "day", summary.hourly ? "Hour" : "Day")}
          </h_flex>
        </h_flex>
        {this.breakdown === "model"
          ? modelTable(summary, agents, t)
          : dayTable(summary, agents, summary.hourly ? "Hour" : "Day", t)}
      </v_flex>
    );
  }
}

const readTheme = (): StatsTheme => theme() as StatsTheme;

function providerColor(agent: string, t: StatsTheme): Color {
  const value = USAGE_STATS__PROVIDER_COLORS[agent] ?? "muted";
  return value.startsWith("#") ? (value as Color) : themeColor((t as Record<string, Color>)[value]);
}

function agentIcon(agent: UsageAgent | undefined, key: string, t: StatsTheme): NativeElement {
  return logoIcon(
    { icon: agent?.icon, tint: agent?.tint, name: agent?.name ?? key },
    USAGE_STATS__ICON_PX,
    t,
  );
}

type DropdownTriggerSizes = { heightPx?: number; chevronSizePx?: number };

function dropdownTrigger(
  triggerId: string,
  label: string,
  open: boolean,
  t: StatsTheme,
  { heightPx = 32, chevronSizePx = 12 }: DropdownTriggerSizes = {},
): NativeElement {
  return (
    <h_flex
      id={triggerId}
      accessibility_label={label}
      h={heightPx}
      px={10}
      gap={6}
      items_center
      rounded={USAGE_STATS__RADIUS_PX}
      cursor_pointer
      bg={open ? t.raised : undefined}
      hover={(s) => s.bg(t.hover)}
    >
      {label}
      <svg
        path={PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_DOWN_SVG}
        size={chevronSizePx}
        text_color={t.muted}
      />
    </h_flex>
  );
}

const dot = (
  color: Color,
  { dotSizePx = USAGE_STATS__DOT_PX }: { dotSizePx?: number } = {},
): NativeElement => <div size={dotSizePx} flex_none rounded_full bg={color} />;

function providerRow(
  provider: UsageSummary["providers"][number],
  agent: UsageAgent | undefined,
  t: StatsTheme,
): NativeElement {
  return (
    <v_flex gap={4}>
      <h_flex items_center gap={10}>
        {dot(providerColor(provider.agent, t))}
        {agentIcon(agent, provider.agent, t)}
        <div text_size={USAGE_STATS__TITLE_PX}>{agent?.name ?? provider.agent}</div>
        <div text_color={t.muted}>{`${provider.sessions} sessions`}</div>
        <div flex_1 />
        <div text_size={USAGE_STATS__TITLE_PX}>{formatCompactTokens(provider.tokens)}</div>
      </h_flex>
      <div text_color={t.muted}>{`${formatShare(provider.share)} of tokens`}</div>
    </v_flex>
  );
}

function summaryColumn(
  summary: UsageSummary,
  agents: ReadonlyMap<string, UsageAgent>,
  t: StatsTheme,
  { summaryWidthPx = USAGE_STATS__SUMMARY_WIDTH_PX }: { summaryWidthPx?: number } = {},
): NativeElement {
  return (
    <v_flex w={summaryWidthPx} flex_none gap={22}>
      <v_flex gap={4}>
        <div text_size={USAGE_STATS__HERO_PX} font_semibold>
          {formatCompactTokens(summary.total)}
        </div>
        <div text_color={t.muted}>{`${summary.sessions} sessions`}</div>
      </v_flex>
      {summary.providers.map((provider) => providerRow(provider, agents.get(provider.agent), t))}
    </v_flex>
  );
}

function sectionTitle(text: string): NativeElement {
  return (
    <div text_size={USAGE_STATS__TITLE_PX} font_semibold>
      {text}
    </div>
  );
}

function totalsSection(summary: UsageSummary, t: StatsTheme): NativeElement {
  const cell = (label: string, value: number) => (
    <v_flex flex_1 gap={6}>
      <div text_color={t.muted}>{label}</div>
      <div text_size={USAGE_STATS__VALUE_PX}>{formatCompactTokens(value)}</div>
    </v_flex>
  );
  return (
    <v_flex gap={16}>
      {sectionTitle("Totals")}
      <h_flex>
        {cell("Processed tokens", summary.total)}
        {cell("Cached input", summary.totals.cacheRead)}
        {cell("Uncached input", summary.totals.input)}
        {cell("Output", summary.totals.output)}
      </h_flex>
    </v_flex>
  );
}

type TypePart = { label: string; value: number; color: Color };

function typeSegment(
  part: TypePart,
  first: boolean,
  last: boolean,
  { minSegmentPx = USAGE_STATS__TYPE_BAR_MIN_SEGMENT_PX }: { minSegmentPx?: number } = {},
): NativeElement {
  const cap = USAGE_STATS__TYPE_BAR_HEIGHT_PX / 2;
  return (
    <div
      h_full
      min_w={minSegmentPx}
      flex_basis={0}
      flex_grow={part.value}
      bg={part.color}
      rounded_l={first ? cap : USAGE_STATS__TYPE_BAR_RADIUS_PX}
      rounded_r={last ? cap : USAGE_STATS__TYPE_BAR_RADIUS_PX}
    />
  );
}

type TypesSectionSizes = { barHeightPx?: number; legendSwatchPx?: number };

function typesSection(
  summary: UsageSummary,
  t: StatsTheme,
  {
    barHeightPx = USAGE_STATS__TYPE_BAR_HEIGHT_PX,
    legendSwatchPx = USAGE_STATS__TYPE_LEGEND_SWATCH_PX,
  }: TypesSectionSizes = {},
): NativeElement {
  const { input, cacheRead, cacheWrite, output } = summary.totals;
  const parts: TypePart[] = (
    [
      ["Input", input],
      ["Cache read", cacheRead],
      ["Cache write", cacheWrite],
      ["Output", output],
    ] as const
  ).map(([label, value], i) => ({
    label,
    value,
    color: fadeColor(themeColor(t.foreground), USAGE_STATS__TYPE_ALPHAS[i] ?? 1),
  }));

  const shown = parts.filter((part) => part.value > 0);
  return (
    <v_flex gap={16} items_start>
      {sectionTitle("Tokens by type")}
      <v_flex gap={14}>
        <h_flex w_full h={barHeightPx} gap={USAGE_STATS__TYPE_BAR_GAP_PX}>
          {shown.map((part, i) => typeSegment(part, i === 0, i === shown.length - 1))}
        </h_flex>
        <h_flex gap={USAGE_STATS__TYPE_LEGEND_GAP_PX} flex_wrap>
          {parts.map((part) => (
            <h_flex gap={8} items_center>
              <div size={legendSwatchPx} rounded={2} bg={part.color} />
              <div text_color={t.muted}>{part.label}</div>
              <div>{formatCompactTokens(part.value)}</div>
            </h_flex>
          ))}
        </h_flex>
      </v_flex>
    </v_flex>
  );
}

type ModelTableSizes = {
  rankColumnWidthPx?: number;
  valueColumnWidthPx?: number;
  shareBarHeightPx?: number;
  rowHeightPx?: number;
};

function modelHeader(
  t: StatsTheme,
  {
    rankColumnWidthPx = 40,
    valueColumnWidthPx = 90,
    rowHeightPx = USAGE_STATS__ROW_HEIGHT_PX,
  }: ModelTableSizes = {},
): NativeElement {
  return (
    <h_flex h={rowHeightPx} items_center border_b_1 border_color={t.border} text_color={t.muted}>
      <div w={rankColumnWidthPx}>#</div>
      <div flex_1>Model</div>
      <div w={valueColumnWidthPx} flex justify_end>
        Share
      </div>
      <div w={valueColumnWidthPx} flex justify_end>
        Tokens
      </div>
    </h_flex>
  );
}

function modelRow(
  model: UsageSummary["models"][number],
  rank: number,
  top: number,
  agents: ReadonlyMap<string, UsageAgent>,
  {
    t,
    rankColumnWidthPx = 40,
    valueColumnWidthPx = 90,
    shareBarHeightPx = USAGE_STATS__SHARE_BAR_HEIGHT_PX,
  }: ModelTableSizes & { t: StatsTheme },
): NativeElement {
  const barWidth = top > 0 ? (model.share / top) * USAGE_STATS__SHARE_BAR_MAX_WIDTH_PX : 0;
  return (
    <h_flex h={USAGE_STATS__ROW_HEIGHT_PX + 8} items_center border_b_1 border_color={t.border}>
      <div w={rankColumnWidthPx} text_color={t.muted}>
        {String(rank)}
      </div>
      <v_flex flex_1 min_w={0} gap={6}>
        <h_flex gap={10} items_center>
          {agentIcon(agents.get(model.agent), model.agent, t)}
          <div truncate>{model.model}</div>
        </h_flex>
        <div
          h={shareBarHeightPx}
          w={Math.max(4, barWidth)}
          rounded_full
          bg={providerColor(model.agent, t)}
        />
      </v_flex>
      <div w={valueColumnWidthPx} flex justify_end>
        {formatShare(model.share)}
      </div>
      <div w={valueColumnWidthPx} flex justify_end>
        {formatCompactTokens(model.tokens)}
      </div>
    </h_flex>
  );
}

function modelTable(
  summary: UsageSummary,
  agents: ReadonlyMap<string, UsageAgent>,
  t: StatsTheme,
): NativeElement {
  const top = summary.models[0]?.share ?? 0;
  const header = modelHeader(t);
  if (!summary.models.length)
    return (
      <v_flex>
        {header}
        <div py={16} text_color={t.muted}>
          No usage in this period.
        </div>
      </v_flex>
    );
  return (
    <v_flex>
      {header}
      {summary.models.map((model, i) => modelRow(model, i + 1, top, agents, { t }))}
    </v_flex>
  );
}

function dayTable(
  summary: UsageSummary,
  agents: ReadonlyMap<string, UsageAgent>,
  unit: string,
  t: StatsTheme,
  { rowHeightPx = USAGE_STATS__ROW_HEIGHT_PX }: { rowHeightPx?: number } = {},
): NativeElement {
  const column = (child: string, columnWidthPx = 120): NativeElement => (
    <div w={columnWidthPx} flex justify_end>
      {child}
    </div>
  );
  return (
    <v_flex>
      <h_flex h={rowHeightPx} items_center border_b_1 border_color={t.border} text_color={t.muted}>
        <div flex_1>{unit}</div>
        {summary.providers.map((p) => column(agents.get(p.agent)?.name ?? p.agent))}
        {column("Total tokens")}
      </h_flex>
      {[...summary.buckets].reverse().map((bucket) => (
        <h_flex h={rowHeightPx} items_center border_b_1 border_color={t.border}>
          <div flex_1>{bucket.label}</div>
          {summary.providers.map((p) => column(formatCompactTokens(bucket.byAgent[p.agent] ?? 0)))}
          {column(formatCompactTokens(bucket.total))}
        </h_flex>
      ))}
    </v_flex>
  );
}
